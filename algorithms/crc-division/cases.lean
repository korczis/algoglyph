import algorithms.«crc-division».algorithm

/-!
# CRC as polynomial division, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/crc-division/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_crc8_check`: crc 8 7 0 false 0 [49, 50, 51, 52, 53, 54, 55, 56, 57] = 244
- `case_crc16_ccitt_false_check`: crc 16 4129 65535 false 0 [49, 50, 51, 52, 53, 54, 55, 56, 57] = 10673
- `case_crc24_openpgp_check`: crc 24 8801531 11994318 false 0 [49, 50, 51, 52, 53, 54, 55, 56, 57] = 2215682
- `case_crc32_check`: crc 32 79764919 4294967295 true 4294967295 [49, 50, 51, 52, 53, 54, 55, 56, 57] = 3421780262
- `case_crc5_usb_check`: crc 5 5 31 true 31 [49, 50, 51, 52, 53, 54, 55, 56, 57] = 25
- `case_empty_message`: crc 8 7 165 false 0 [] = 165
- `case_one_bit_set`: crc 8 7 0 false 0 [1] = 7
- `case_zero_message`: crc 16 4129 0 false 0 [0, 0, 0, 0] = 0

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.CrcDivision

theorem case_crc8_check : crc 8 7 0 false 0 [49, 50, 51, 52, 53, 54, 55, 56, 57] = 244 := by decide +kernel

theorem case_crc16_ccitt_false_check : crc 16 4129 65535 false 0 [49, 50, 51, 52, 53, 54, 55, 56, 57] = 10673 := by decide +kernel

theorem case_crc24_openpgp_check : crc 24 8801531 11994318 false 0 [49, 50, 51, 52, 53, 54, 55, 56, 57] = 2215682 := by decide +kernel

theorem case_crc32_check : crc 32 79764919 4294967295 true 4294967295 [49, 50, 51, 52, 53, 54, 55, 56, 57] = 3421780262 := by decide +kernel

theorem case_crc5_usb_check : crc 5 5 31 true 31 [49, 50, 51, 52, 53, 54, 55, 56, 57] = 25 := by decide +kernel

theorem case_empty_message : crc 8 7 165 false 0 [] = 165 := by decide +kernel

theorem case_one_bit_set : crc 8 7 0 false 0 [1] = 7 := by decide +kernel

theorem case_zero_message : crc 16 4129 0 false 0 [0, 0, 0, 0] = 0 := by decide +kernel

end Algoglyph.CrcDivision
