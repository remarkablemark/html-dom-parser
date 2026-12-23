import { Comment, Element, ProcessingInstruction, Text } from 'domhandler';

import type { DOMNode } from '../types';
import { CASE_SENSITIVE_TAG_NAMES_MAP } from './constants';

// The browser normalizes carriage returns to newlines when it parses HTML, so
// they are swapped with a placeholder. The placeholder consists of whitespace
// only because a carriage return can be anywhere in the markup (e.g., inside of
// a tag or between table rows) and it must not change how the HTML is parsed.
// It's random so that HTML cannot guess it (e.g., with `&#12;&#9;&#12;`).
const CARRIAGE_RETURN = '\r';
const CARRIAGE_RETURN_REGEX = new RegExp(CARRIAGE_RETURN, 'g');
const CARRIAGE_RETURN_PLACEHOLDER = `\f${Array.from({ length: 32 }, () =>
  Math.random() < 0.5 ? '\t' : ' ',
).join('')}\f`;
const CARRIAGE_RETURN_PLACEHOLDER_REGEX = new RegExp(
  CARRIAGE_RETURN_PLACEHOLDER,
  'g',
);

/**
 * Gets case-sensitive tag name.
 *
 * @param tagName - Tag name in lowercase.
 * @returns - Case-sensitive tag name.
 */
function getCaseSensitiveTagName(tagName: string): string | undefined {
  return CASE_SENSITIVE_TAG_NAMES_MAP[tagName];
}

/**
 * Formats DOM attributes to a hash map.
 *
 * @param attributes - List of attributes.
 * @param isEscaped - Whether special characters were escaped before parsing.
 * @returns - Map of attribute name to value.
 */
function formatAttributes(attributes: NamedNodeMap, isEscaped: boolean) {
  const map: Record<string, string> = {};
  let index = 0;
  const attributesLength = attributes.length;

  // `NamedNodeMap` is array-like
  for (; index < attributesLength; index++) {
    const attribute = attributes[index];
    map[attribute.name] = isEscaped
      ? revertEscapedCharacters(attribute.value)
      : attribute.value;
  }

  return map;
}

/**
 * Corrects the tag name if it is case-sensitive (SVG).
 * Otherwise, returns the lowercase tag name (HTML).
 *
 * @param tagName - Lowercase tag name.
 * @returns - Formatted tag name.
 */
function formatTagName(tagName: string): string {
  tagName = tagName.toLowerCase();
  const caseSensitiveTagName = getCaseSensitiveTagName(tagName);

  if (caseSensitiveTagName) {
    return caseSensitiveTagName;
  }

  return tagName;
}

/**
 * Checks if an HTML string contains an opening tag (case-insensitive).
 *
 * @param html - HTML string.
 * @param tagName - Tag name to search for (e.g., 'head' or 'body').
 * @returns - Whether the tag is found.
 */
export function hasOpenTag(html: string, tagName: string): boolean {
  const openTag = '<' + tagName;
  const index = html.toLowerCase().indexOf(openTag);

  if (index === -1) {
    return false;
  }

  const char = html[index + openTag.length];
  // the character after the tag name must be '>' or whitespace (for attributes)
  return (
    char === '>' ||
    char === ' ' ||
    char === '\t' ||
    char === '\n' ||
    char === '\f' ||
    char === '\r' ||
    char === '/'
  );
}

/**
 * Escapes special characters before parsing.
 *
 * @param html - The HTML string.
 * @returns - HTML string with escaped special characters.
 */
export function escapeSpecialCharacters(html: string): string {
  return html.replace(CARRIAGE_RETURN_REGEX, CARRIAGE_RETURN_PLACEHOLDER);
}

/**
 * Reverts escaped special characters back to actual characters.
 *
 * @param text - The text with escaped characters.
 * @returns - Text with escaped characters reverted.
 */
export function revertEscapedCharacters(text: string): string {
  return text.replace(CARRIAGE_RETURN_PLACEHOLDER_REGEX, CARRIAGE_RETURN);
}

/**
 * Transforms DOM nodes to `domhandler` nodes.
 *
 * @param nodes - DOM nodes.
 * @param parent - Parent node.
 * @param directive - Directive.
 * @param isEscaped - Whether special characters were escaped before parsing.
 * @returns - Nodes.
 */
export function formatDOM(
  nodes: NodeList,
  parent: DOMNode | null = null,
  directive?: string,
  isEscaped = true,
): DOMNode[] {
  const domNodes = [];
  let current;
  let index = 0;
  const nodesLength = nodes.length;

  for (; index < nodesLength; index++) {
    const node = nodes[index];
    const value = node.nodeValue ?? '';

    // set the node data given the type
    switch (node.nodeType) {
      case 1: {
        const tagName = formatTagName(node.nodeName);

        // script, style, or tag
        current = new Element(
          tagName,
          formatAttributes((node as HTMLElement).attributes, isEscaped),
        );

        current.children = formatDOM(
          // template children are on content
          tagName === 'template'
            ? (node as HTMLTemplateElement).content.childNodes
            : node.childNodes,
          current,
          undefined,
          isEscaped,
        );

        break;
      }

      /* v8 ignore start */
      case 3:
        current = new Text(isEscaped ? revertEscapedCharacters(value) : value);
        break;

      case 8:
        current = new Comment(
          isEscaped ? revertEscapedCharacters(value) : value,
        );
        break;
      /* v8 ignore stop */

      default:
        continue;
    }

    // set previous node next
    const prev = domNodes[index - 1] ?? null;
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (prev) {
      prev.next = current;
    }

    // set properties for current node
    current.parent = parent as Element;
    current.prev = prev;
    current.next = null;

    domNodes.push(current);
  }

  if (directive) {
    current = new ProcessingInstruction(
      directive.substring(0, directive.indexOf(' ')).toLowerCase(),
      directive,
    );

    current.next = domNodes[0] ?? null;
    current.parent = parent as Element;
    domNodes.unshift(current);

    if (domNodes[1]) {
      domNodes[1].prev = domNodes[0];
    }
  }

  return domNodes;
}
