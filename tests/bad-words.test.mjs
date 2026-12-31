import assert from "node:assert/strict";
import { test } from "node:test";
import { maskBadWords } from "../src/lib/bad-words.ts";

test("che từ tục trong nội dung công khai, không phân biệt hoa thường và cách gõ dấu", () => {
  assert.equal(maskBadWords("what the FUCK"), "what the ****");
  assert.equal(maskBadWords("Đéo hay".normalize("NFD")), "*** hay");
});

test("không che nhầm tên người, tên bài và từ thường", () => {
  for (const s of ["Scunthorpe", "Moby Dick", "Shitake", "Đức Lộn xộn", "Nguyễn Cặp Đôi", "Bach – Gigue", "Hồng Đào", "Đi học"]) assert.equal(maskBadWords(s), s);
});
