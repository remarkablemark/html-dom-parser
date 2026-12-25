import type { TrustedTypePolicy } from '../types';
import { escapeSpecialCharacters, hasOpenTag } from './utilities';

// constants
const HTML = 'html';
const HEAD = 'head';
const BODY = 'body';
// matches a comment or an opening tag, and captures the tag name (e.g., <h1>)
const COMMENT_OR_TAG_REGEX = /<!--(?:-?>|[^]*?(?:--!?>|$))|<([a-zA-Z][^\s/>]*)/;

export function getHTMLForInnerHTML(
  html: string,
  trustedTypePolicy?: TrustedTypePolicy,
) {
  return trustedTypePolicy ? trustedTypePolicy.createHTML(html) : html;
}

// falls back to `parseFromString` if `createHTMLDocument` cannot be used
/* v8 ignore start */
let parseFromDocument = (
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  html: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  tagName?: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  trustedTypePolicy?: TrustedTypePolicy,
): Document => {
  throw new Error(
    'This browser does not support `document.implementation.createHTMLDocument`',
  );
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
let parseFromString = (html: string, tagName?: string): Document => {
  throw new Error(
    'This browser does not support `DOMParser.prototype.parseFromString`',
  );
};

const DOMParser = typeof window === 'object' && window.DOMParser;

/**
 * DOMParser (performance: slow).
 *
 * @see https://developer.mozilla.org/docs/Web/API/DOMParser#Parsing_an_SVG_or_HTML_document
 */
if (typeof DOMParser === 'function') {
  const domParser = new DOMParser();
  const mimeType = 'text/html';

  /**
   * Creates an HTML document using `DOMParser.parseFromString`.
   *
   * @param html - The HTML string.
   * @param tagName - The element to render the HTML (with 'body' as fallback).
   * @returns - Document.
   */
  parseFromString = (html: string, tagName?: string): Document => {
    if (tagName) {
      html = `<${tagName}>${html}</${tagName}>`;
    }

    return domParser.parseFromString(html, mimeType);
  };

  parseFromDocument = parseFromString;
}

/**
 * DOMImplementation (performance: fair).
 *
 * @see https://developer.mozilla.org/docs/Web/API/DOMImplementation/createHTMLDocument
 */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
if (typeof document === 'object' && document.implementation) {
  const htmlDocument = document.implementation.createHTMLDocument();

  /**
   * Use HTML document created by `document.implementation.createHTMLDocument`.
   *
   * @param html - The HTML string.
   * @param tagName - The element to render the HTML (with 'body' as fallback).
   * @returns - Document
   */
  parseFromDocument = function (
    html: string,
    tagName?: string,
    trustedTypePolicy?: TrustedTypePolicy,
  ): Document {
    if (tagName) {
      const element = htmlDocument.documentElement.querySelector(tagName);

      if (element) {
        element.innerHTML = getHTMLForInnerHTML(
          html,
          trustedTypePolicy,
        ) as string;
      }

      return htmlDocument;
    }

    htmlDocument.documentElement.innerHTML = getHTMLForInnerHTML(
      html,
      trustedTypePolicy,
    ) as string;
    return htmlDocument;
  };
}

/**
 * Template (performance: fast).
 *
 * @see https://developer.mozilla.org/docs/Web/HTML/Element/template
 */
const template =
  typeof document === 'object' && document.createElement('template');

let parseFromTemplate: (
  html: string,
  trustedTypePolicy?: TrustedTypePolicy,
) => NodeList;

// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
if (template && template.content) {
  /**
   * Uses a template element (content fragment) to parse HTML.
   *
   * @param html - HTML string.
   * @returns - Nodes.
   */
  parseFromTemplate = (
    html: string,
    trustedTypePolicy?: TrustedTypePolicy,
  ): NodeList => {
    template.innerHTML = getHTMLForInnerHTML(html, trustedTypePolicy) as string;
    return template.content.childNodes;
  };
}

const createNodeList = () => document.createDocumentFragment().childNodes;
/* v8 ignore stop */

/**
 * Gets the name of the first tag that's not inside of a comment.
 *
 * @param html - HTML string.
 * @returns - Lowercase tag name.
 */
function getFirstTagName(html: string): string | undefined {
  const regex = new RegExp(COMMENT_OR_TAG_REGEX, 'g');
  let match = regex.exec(html);

  // no tag name means that it's a comment
  while (match && !match[1]) {
    match = regex.exec(html);
  }

  return match?.[1].toLowerCase();
}

/**
 * Parses HTML string to DOM nodes.
 *
 * @param html - HTML markup.
 * @param trustedTypePolicy - Trusted Types policy.
 * @returns - DOM nodes.
 */
export default function domparser(
  html: string,
  trustedTypePolicy?: TrustedTypePolicy,
): NodeList {
  // Escape special characters before parsing
  html = escapeSpecialCharacters(html);

  const firstTagName = getFirstTagName(html);

  switch (firstTagName) {
    case HTML: {
      const doc = parseFromString(html);

      // the created document may come with filler head/body elements,
      // so make sure to remove them if they don't actually exist
      if (!hasOpenTag(html, HEAD)) {
        const element = doc.querySelector(HEAD);
        element?.parentNode?.removeChild(element);
      }

      if (!hasOpenTag(html, BODY)) {
        const element = doc.querySelector(BODY);
        element?.parentNode?.removeChild(element);
      }

      return doc.querySelectorAll(HTML);
    }

    case HEAD:
    case BODY: {
      const elements = parseFromDocument(
        html,
        undefined,
        trustedTypePolicy,
      ).querySelectorAll(firstTagName);

      // if there's a sibling element, then return both elements
      /* v8 ignore next */
      if (hasOpenTag(html, BODY) && hasOpenTag(html, HEAD)) {
        return elements[0].parentNode?.childNodes ?? createNodeList();
      }

      return elements;
    }

    // low-level tag or text
    /* v8 ignore start */
    default: {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (parseFromTemplate) {
        return parseFromTemplate(html, trustedTypePolicy);
      }

      const element = parseFromDocument(
        html,
        BODY,
        trustedTypePolicy,
      ).querySelector(BODY);

      return element?.childNodes ?? createNodeList();
    }
    /* v8 ignore stop */
  }
}
