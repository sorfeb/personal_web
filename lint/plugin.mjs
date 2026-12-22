// Project lint rules, loaded by .oxlintrc.json `jsPlugins`.
// Covered by e2e/lint.spec.ts, which runs oxlint on seeded source.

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

export default {
  meta: { name: 'personal-web' },
  rules: { 'no-viewport-layout': noViewportLayout },
};
