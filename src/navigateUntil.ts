import {
  ERR_NAVIGATE_UNTIL_INVALID_MAX_NAVIGATION_ATTEMPTS,
  ERR_NAVIGATE_UNTIL_NOT_FOUND,
} from "./errors";
import type { NavigateOptions } from "./NavigateOptions";
import type { SpokenPhraseMatcher } from "./SpokenPhraseMatcher";

const DEFAULT_MAX_NAVIGATION_ATTEMPTS = 10;

function matchesSpokenPhrase(
  spokenPhrase: string,
  matcher: SpokenPhraseMatcher,
): boolean {
  if (typeof matcher === "function") {
    return matcher(spokenPhrase);
  }

  if (matcher instanceof RegExp) {
    matcher.lastIndex = 0;

    return matcher.test(spokenPhrase);
  }

  return spokenPhrase === matcher;
}

export async function navigateUntil(
  lastSpokenPhrase: () => Promise<string>,
  navigate: () => Promise<void>,
  spokenPhraseMatcher: SpokenPhraseMatcher,
  {
    maxNavigationAttempts = DEFAULT_MAX_NAVIGATION_ATTEMPTS,
  }: NavigateOptions = {},
): Promise<void> {
  if (
    !Number.isSafeInteger(maxNavigationAttempts) ||
    maxNavigationAttempts < 0
  ) {
    throw new RangeError(ERR_NAVIGATE_UNTIL_INVALID_MAX_NAVIGATION_ATTEMPTS);
  }

  const spokenPhrase = await lastSpokenPhrase();

  if (matchesSpokenPhrase(spokenPhrase, spokenPhraseMatcher)) {
    return;
  }

  for (let i = 0; i < maxNavigationAttempts; i++) {
    await navigate();

    const spokenPhrase = await lastSpokenPhrase();

    if (matchesSpokenPhrase(spokenPhrase, spokenPhraseMatcher)) {
      return;
    }
  }

  throw new Error(`${ERR_NAVIGATE_UNTIL_NOT_FOUND}${maxNavigationAttempts}`);
}
