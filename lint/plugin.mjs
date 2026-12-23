// Project lint rules, loaded by .oxlintrc.json `jsPlugins`.
// Covered by e2e/lint.spec.ts, which runs oxlint on seeded source.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

const message =
  'Viewport state chooses what renders. The server cannot know the viewport, so phones get the ' +
  'desktop markup and swap after hydration. Render one tree and arrange it with CSS media or ' +
  'container queries. See "Responsive layout" in CLAUDE.md.';

const VIEWPORT_HOOKS = new Set(['useIsMobile', 'useMediaQuery']);

/** Does this expression or statement produce markup? */
function rendersJsx(node) {
  if (!node) return false;
  switch (node.type) {
    case 'JSXElement':
    case 'JSXFragment':
      return true;
    case 'ReturnStatement':
      return rendersJsx(node.argument);
    case 'BlockStatement':
      return node.body.some(rendersJsx);
    case 'ConditionalExpression':
      return rendersJsx(node.consequent) || rendersJsx(node.alternate);
    case 'LogicalExpression':
      return rendersJsx(node.right);
    case 'IfStatement':
      return rendersJsx(node.consequent) || rendersJsx(node.alternate);
    default:
      return false;
  }
}

function mentions(node, names) {
  if (!node) return false;
  switch (node.type) {
    case 'Identifier':
      return names.has(node.name);
    case 'UnaryExpression':
      return mentions(node.argument, names);
    case 'LogicalExpression':
    case 'BinaryExpression':
      return mentions(node.left, names) || mentions(node.right, names);
    default:
      return false;
  }
}

const noViewportLayout = {
  meta: { type: 'problem', docs: { description: message } },
  create(context) {
    /** Variables in this file that hold a viewport hook's result. */
    const names = new Set();

    const check = (test, branches, node) => {
      if (mentions(test, names) && branches.some(rendersJsx)) context.report({ node, message });
    };

    return {
      VariableDeclarator(node) {
        const { init, id } = node;
        if (
          init?.type === 'CallExpression' &&
          VIEWPORT_HOOKS.has(init.callee.name) &&
          id.type === 'Identifier'
        ) {
          names.add(id.name);
        }
      },
      IfStatement: (node) => check(node.test, [node.consequent, node.alternate], node),
      ConditionalExpression: (node) => check(node.test, [node.consequent, node.alternate], node),
      LogicalExpression: (node) => check(node.left, [node.right], node),
    };
  },
};

/**
 * Files that predate `use-ui-button`, with how many raw buttons each may keep.
 * The numbers only go down: a new button over the limit fails, and so does
 * removing one without lowering the number.
 */
const buttonBaseline = JSON.parse(
  readFileSync(path.join(root, 'lint/button-baseline.json'), 'utf8'),
);

const buttonMessage =
  'Raw <button>. Use src/components/ui/Button, which brings sound, focus styling and disabled ' +
  'handling. For a control that is not button-shaped (a card, a tab, a lightbox), disable this ' +
  'line with a reason.';

const useUiButton = {
  meta: { type: 'problem', docs: { description: buttonMessage } },
  create(context) {
    const file = path.relative(root, context.filename).replaceAll('\\', '/');
    const allowed = buttonBaseline[file] ?? 0;
    const buttons = [];
    return {
      JSXOpeningElement(node) {
        if (node.name.type === 'JSXIdentifier' && node.name.name === 'button') buttons.push(node);
      },
      'Program:exit'(program) {
        for (const node of buttons.slice(allowed)) context.report({ node, message: buttonMessage });
        if (buttons.length < allowed) {
          context.report({
            node: program,
            message: `Fewer raw buttons than recorded. Set ${file} to ${buttons.length} in lint/button-baseline.json.`,
          });
        }
      },
    };
  },
};

const keydownMessage =
  'Ad-hoc keydown listener. Register handlers with useGamepadScope so one router decides who gets ' +
  'the input. See "Input & Navigation Model" in CLAUDE.md.';

const noKeydownListener = {
  meta: { type: 'problem', docs: { description: keydownMessage } },
  create(context) {
    return {
      CallExpression(node) {
        const name = node.callee.name ?? node.callee.property?.name;
        if (name !== 'useEventListener' && name !== 'addEventListener') return;
        if (node.arguments.some((arg) => arg.type === 'Literal' && arg.value === 'keydown'))
          context.report({ node, message: keydownMessage });
      },
    };
  },
};

export default {
  meta: { name: 'personal-web' },
  rules: {
    'no-viewport-layout': noViewportLayout,
    'use-ui-button': useUiButton,
    'no-keydown-listener': noKeydownListener,
  },
};
