//! YAML in and out of the CLI, in one place: `serde-saphyr` (safe Rust) set to the schema the
//! repository's files were written against, the one `serde_yaml` read. A document without a type
//! of its own is read as a `serde_json::Value`.

use serde::de::DeserializeOwned;
use serde::Serialize;
use serde_saphyr::options::{MergeKeyPolicy, NonFiniteFloatPolicy};

/// Reads one YAML document. `yes` and `on` are strings, not booleans; `007`, `1_000` and `0XFF`
/// are strings, not numbers; `<<` is a key like any other; a repeated key is an error. The error
/// is one line that names the place.
pub fn from_str<T: DeserializeOwned>(text: &str) -> Result<T, String> {
    let options = serde_saphyr::options! {
        strict_booleans: true,
        leading_zero_numbers_as_strings: true,
        allow_numeric_underscores: false,
        lowercase_radix_prefixes_only: true,
        merge_keys: MergeKeyPolicy::AsOrdinary,
        non_finite_float_policy: NonFiniteFloatPolicy::PassThrough,
        with_snippet: false,
    };
    serde_saphyr::from_str_with_options(text, options).map_err(|e| e.to_string())
}

/// Writes a value as block YAML, each string on one line however long it is.
pub fn to_string<T: Serialize>(value: &T) -> Result<String, String> {
    let options = serde_saphyr::ser_options! { prefer_block_scalars: false };
    serde_saphyr::to_string_with_options(value, options).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use serde_json::{json, Value};

    use super::*;

    fn read(text: &str) -> Value {
        from_str(text).unwrap_or_else(|e| panic!("{text:?}: {e}"))
    }

    #[test]
    fn plain_scalars_keep_the_types_the_files_were_written_against() {
        assert_eq!(
            read("[yes, on, True, 007, 1_000, 0XFF, 0xFF, 1.5, 2026-12-01, 12:30, ~, .nan]"),
            json!([
                "yes",
                "on",
                true,
                "007",
                "1_000",
                "0XFF",
                255,
                1.5,
                "2026-12-01",
                "12:30",
                null,
                null
            ])
        );
        assert_eq!(read("on: 1"), json!({ "on": 1 }));
        assert_eq!(
            read("<<: {a: 1}\nb: 2"),
            json!({ "<<": { "a": 1 }, "b": 2 })
        );
        assert_eq!(read("# nothing\n"), Value::Null);
    }

    #[test]
    fn a_malformed_document_is_one_line_that_names_the_place() {
        for (text, place) in [
            ("a: 1\na: 2\n", "line 2, column 1"),
            ("a: b: c\n", "line 1, column 5"),
            ("a: [1, 2\n", "line 1, column 4"),
            ("a: \"open\n", "line 1, column 4"),
            ("a: *nowhere\n", "line 1, column 4"),
            ("a: 1\n---\nb: 2\n", "line 3, column 1"),
        ] {
            let error = from_str::<Value>(text).expect_err(text);
            assert!(error.contains(place), "{text:?}: {error}");
            assert_eq!(error.lines().count(), 1, "{text:?}: {error}");
        }
    }

    #[test]
    fn what_is_written_reads_back_the_same() {
        let long = "word ".repeat(60) + "end: it's \"quoted\"";
        let value = json!({
            "check": true, "empty": [], "long": long, "n": null, "number": 1, "two": "a\nb",
            "strings": ["", "yes", "1", "007", "- x", "#x", "a: b", " lead", "\u{221e}", "null"]
        });
        let text = to_string(&value).unwrap();
        assert_eq!(read(&text), value);
        assert!(text
            .lines()
            .any(|l| l.starts_with("long: ") && l.contains("end")));
        assert_eq!(
            to_string(&json!({ "params": ["keys"], "title": "AVL tree sort" })).unwrap(),
            "params:\n- keys\ntitle: AVL tree sort\n"
        );
    }

    #[test]
    fn a_value_that_fails_to_serialise_is_an_error() {
        let error = to_string(&Failing).unwrap_err();
        assert!(error.contains("no such value"), "{error}");
    }

    struct Failing;

    impl Serialize for Failing {
        fn serialize<S: serde::Serializer>(&self, _: S) -> Result<S::Ok, S::Error> {
            Err(serde::ser::Error::custom("no such value"))
        }
    }
}
