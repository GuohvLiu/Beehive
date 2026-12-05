export default {
  extends: ['stylelint-config-standard'],
  customSyntax: 'postcss-less',
  overrides: [
    // .vue 里的样式块按 CSS 语法检查，所以组件内只用 CSS 变量与嵌套
    { files: ['**/*.vue'], customSyntax: 'postcss-html' },
  ],
  ignoreFiles: ['dist/**/*', 'node_modules/**/*'],
  rules: {
    // BEM 与语义化命名并存，不做强制格式约束
    'selector-class-pattern': null,
    'custom-property-pattern': null,
    // 组件内样式按就近原则书写，不要求严格顺序
    'no-descending-specificity': null,
    // Element Plus 的深层选择器需要穿透
    'selector-pseudo-class-no-unknown': [
      true,
      { ignorePseudoClasses: ['deep', 'global', 'slotted'] },
    ],
  },
}
