import assert from "node:assert/strict";
import { isFirebaseSqlConnectReviewsEnabled } from "../../lib/firebase/review-data";

const previousFlag = process.env.FIREBASE_SQL_CONNECT_REVIEWS_ENABLED;
try {
  delete process.env.FIREBASE_SQL_CONNECT_REVIEWS_ENABLED;
  assert.equal(isFirebaseSqlConnectReviewsEnabled(), false);
  process.env.FIREBASE_SQL_CONNECT_REVIEWS_ENABLED = "true";
  assert.equal(isFirebaseSqlConnectReviewsEnabled(), true);
  process.env.FIREBASE_SQL_CONNECT_REVIEWS_ENABLED = "TRUE";
  assert.equal(isFirebaseSqlConnectReviewsEnabled(), false);
} finally {
  if (previousFlag === undefined) {
    delete process.env.FIREBASE_SQL_CONNECT_REVIEWS_ENABLED;
  } else {
    process.env.FIREBASE_SQL_CONNECT_REVIEWS_ENABLED = previousFlag;
  }
}
console.log("PASS: Reviews API backend switch is false by default and requires exact true.");