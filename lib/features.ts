// Switches for parts of the site that are still being tried out.
//
// PLAY: the Grade 3 daily practice at /play (docs/PLAY.md). Set it to false and deploy to take
// it off the site: the home page stops linking to it and /play says it is not available.
// Nothing else on the site depends on it, and no saved progress is lost (it keeps its levels
// in the same store as every other test).
export const PLAY = true;

// KID_TESTS: the playful look of the Elementary tests (docs/KID.md): a quest with a buddy,
// things to collect and a sticker book. Set it to false and deploy to show those tests the way
// every other level looks. Problems, grading and saved levels are the same either way.
export const KID_TESTS = true;
