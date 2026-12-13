//! What every capability's JSON contract shares: the request cap, the refusal classes, the order
//! a request is checked in, the `{ ok, result | error }` envelope, and the buffers of the wasm
//! ABI. A capability keeps its own types, reasons, limits and rules in its own module; no
//! capability parses or wraps a request any other way.
use serde::{de::DeserializeOwned, Deserialize, Serialize};

/// The largest request any capability reads, in bytes, checked before parsing.
pub const MAX_REQUEST_BYTES: usize = 1 << 20;

/// The class of a refusal: stable across versions and identical on every interface.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    /// The request is not a valid input of this contract.
    InvalidInput,
    /// The request is valid in shape but larger than the limits allow.
    LimitExceeded,
    /// The request asks for a contract version this build does not implement.
    UnsupportedVersion,
}

/// A capability's reasons: its own enum, with the three every request can meet named here.
pub trait Refusal: Copy {
    const MALFORMED: Self;
    const TOO_LARGE: Self;
    const UNSUPPORTED: Self;
    /// The class the reason belongs to.
    fn code(self) -> ErrorCode;
}

/// A refusal: the class, the reason, the field it concerns and a sentence for a person.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[cfg_attr(feature = "schema", schemars(rename = "ContractError"))]
pub struct ContractError<R> {
    pub code: ErrorCode,
    pub reason: R,
    /// The input field at fault, as a path such as `grid.walls[3]`; null when it is the whole.
    #[cfg_attr(feature = "schema", schemars(required))]
    pub field: Option<String>,
    pub message: String,
}

impl<R: Refusal> ContractError<R> {
    pub fn new(reason: R, field: Option<&str>, message: impl Into<String>) -> Self {
        ContractError {
            code: reason.code(),
            reason,
            field: field.map(str::to_owned),
            message: message.into(),
        }
    }

    /// The refusal of a request of `len` bytes past [`MAX_REQUEST_BYTES`], whoever measured it:
    /// the kernel on a string, a transport on bytes it would not decode.
    pub fn too_large(len: usize) -> Self {
        Self::new(
            R::TOO_LARGE,
            None,
            format!("the request is {len} bytes; at most {MAX_REQUEST_BYTES} are read"),
        )
    }

    /// The refusal of a contract version this build does not implement.
    pub fn unsupported(asked: impl std::fmt::Display, implemented: u32) -> Self {
        Self::new(
            R::UNSUPPORTED,
            Some("contract_version"),
            format!(
                "contract version {asked} is not implemented; this build implements {implemented}"
            ),
        )
    }
}

impl<R> std::fmt::Display for ContractError<R> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let code = serde_json::to_value(self.code).unwrap_or_default();
        let code = code.as_str().unwrap_or("error");
        match &self.field {
            Some(field) => write!(f, "{code}: {field}: {}", self.message),
            None => write!(f, "{code}: {}", self.message),
        }
    }
}

impl<R: std::fmt::Debug> std::error::Error for ContractError<R> {}

/// A request's text as its type: the size, then JSON, then the version, then the shape. The
/// version is read before the shape: a request of another version may carry fields this one does
/// not know, and is refused as unsupported_version, not as malformed.
pub fn parse<T: DeserializeOwned, R: Refusal>(
    input: &str,
    version: u32,
) -> Result<T, ContractError<R>> {
    if input.len() > MAX_REQUEST_BYTES {
        return Err(ContractError::too_large(input.len()));
    }
    let malformed = |e: serde_json::Error| ContractError::new(R::MALFORMED, None, e.to_string());
    let value: serde_json::Value = serde_json::from_str(input).map_err(malformed)?;
    if let Some(v) = value.get("contract_version") {
        if v.as_u64() != Some(u64::from(version)) && v.is_number() {
            return Err(ContractError::unsupported(v, version));
        }
    }
    serde_json::from_value(value).map_err(malformed)
}

#[derive(Serialize)]
#[serde(untagged)]
enum Envelope<T, R> {
    Ok { ok: bool, result: T },
    Err { ok: bool, error: ContractError<R> },
}

/// The envelope every in-process client can read: `{"ok":true,"result":…}` or
/// `{"ok":false,"error":…}`. The wasm module returns exactly this text.
pub fn envelope<T: Serialize, R: Serialize>(r: Result<T, ContractError<R>>) -> String {
    let env = match r {
        Ok(result) => Envelope::Ok { ok: true, result },
        Err(error) => Envelope::Err { ok: false, error },
    };
    serde_json::to_string(&env).expect("the result types always serialise")
}

/// The envelope for raw bytes, `len` of them offered: past the cap refused as too large before
/// any decoding, then refused as malformed when not UTF-8, so where a transport cuts a body
/// never changes the code.
pub fn respond_bytes<T: Serialize, R: Refusal + Serialize>(
    bytes: &[u8],
    len: usize,
    handle: impl FnOnce(&str) -> Result<T, ContractError<R>>,
) -> String {
    envelope(if len > MAX_REQUEST_BYTES {
        Err(ContractError::too_large(len))
    } else {
        match std::str::from_utf8(bytes) {
            Ok(text) => handle(text),
            Err(e) => Err(ContractError::new(
                R::MALFORMED,
                None,
                format!("the request is not UTF-8: {e}"),
            )),
        }
    })
}

/// The wasm ABI's two buffers, one pair per capability: the caller writes a request into the
/// input and reads the envelope from the output.
#[cfg(target_arch = "wasm32")]
pub struct Buffers {
    input: std::cell::RefCell<Vec<u8>>,
    output: std::cell::RefCell<String>,
}

#[cfg(target_arch = "wasm32")]
impl Buffers {
    pub const fn new() -> Self {
        Buffers {
            input: std::cell::RefCell::new(Vec::new()),
            output: std::cell::RefCell::new(String::new()),
        }
    }

    /// Room for `len` bytes; null past the cap, and [`Buffers::run`] then refuses the length.
    pub fn input(&self, len: usize) -> *mut u8 {
        if len > MAX_REQUEST_BYTES {
            return std::ptr::null_mut();
        }
        let mut b = self.input.borrow_mut();
        b.clear();
        b.resize(len, 0);
        b.as_mut_ptr()
    }

    /// Answer the first `len` bytes with `respond(bytes, len)`; the envelope's length.
    pub fn run(&self, len: usize, respond: impl FnOnce(&[u8], usize) -> String) -> usize {
        let out = {
            let b = self.input.borrow();
            respond(&b[..len.min(b.len())], len)
        };
        *self.output.borrow_mut() = out;
        self.output.borrow().len()
    }

    /// The envelope, valid until the next run.
    pub fn output(&self) -> *const u8 {
        self.output.borrow().as_ptr()
    }
}
