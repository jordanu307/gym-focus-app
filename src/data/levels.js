// How long you've been lifting, in five steps. The middle one was called "regular" before there were five, and that id
// stays so nobody's saved answer changes.
export const LEVELS = { new: "Brand new", beginner: "Beginner", regular: "Intermediate", advanced: "Advanced", expert: "Expert" };
const ORDER = Object.keys(LEVELS);
export const levelOf = (coach) => Math.max(0, ORDER.indexOf(coach?.experience)); // 0 to 4
export const INTERMEDIATE = 2;
