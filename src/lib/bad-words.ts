/**
 * Từ tục và từ miệt thị rõ ràng, che đi trong tên và nội dung người khác đọc được.
 * Chỉ ghi từ không có nghĩa thường nào khác, để không che nhầm tên người hay tên bài.
 */
const WORDS = [
  "fuck", "fucks", "fucker", "fuckers", "fucking", "fucked", "motherfucker", "shit", "shits", "bullshit", "cunt", "cunts", "bitch", "bitches",
  "whore", "whores", "slut", "sluts", "asshole", "assholes", "nigger", "niggers", "nigga", "faggot", "faggots", "wanker", "wankers",
  "địt", "đụ", "lồn", "cặc", "đéo", "đĩ",
];
const RE = new RegExp(`(?<![\\p{L}\\p{N}])(?:${WORDS.join("|")})(?![\\p{L}\\p{N}])`, "giu");

/** Thay từ tục bằng dấu sao. Chuẩn hóa NFC trước, vì tiếng Việt gõ trên Mac và iPhone có thể tách dấu ra. */
export const maskBadWords = (text: string) => text.normalize("NFC").replace(RE, (w) => "*".repeat([...w].length));
