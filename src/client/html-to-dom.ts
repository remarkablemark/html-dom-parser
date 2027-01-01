import type { HTMLDOMParserOptions } from '../types';
import domparser from './domparser';
import { formatDOM } from './utilities';

// only a directive at the start of the markup counts (e.g., <!doctype html>),
// not text that merely looks like one inside an attribute value or comment;
// a doctype may also hold quoted identifiers
const DIRECTIVE_REGEX = /^(?:<(!doctype [^>]*)|\s*<(![a-zA-Z\s]+))>/i;

/**
 * Parses HTML string to DOM nodes in browser.
 *
 * @param html - HTML markup.
 * @param options - Parser options.
 * @returns - DOM elements.
 */
export default function HTMLDOMParser(
  html: string,
  options?: HTMLDOMParserOptions,
) {
  if (typeof html !== 'string') {
    throw new TypeError('First argument must be a string');
  }

  if (!html) {
    return [];
  }

  // match directive
  const match = DIRECTIVE_REGEX.exec(html);
  const directive = match?.[1] ?? match?.[2];

  return formatDOM(
    domparser(html, options?.trustedTypePolicy),
    null,
    directive,
  );
}
