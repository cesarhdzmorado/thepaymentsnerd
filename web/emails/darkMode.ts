// Shared dark-mode CSS for transactional email templates.
// React Email inlines styles, so these overrides use !important.
// [data-ogsc] / [data-ogsb] are Outlook.com's dark-mode hooks.
// Palette matches DailyNewsletterConsoleV2: page #0A0F0D, body #101915,
// raised #16221C, accent #3DF28F.

const darkRules = `
  body, .page { background: #0A0F0D !important; }
  .shell { background: #101915 !important; border-color: #1E2C25 !important; }
  .t-head { color: #F1F8F4 !important; }
  .t-body { color: #D6E3DB !important; }
  .t-soft { color: #B3C4BA !important; }
  .t-muted { color: #8AA397 !important; }
  .t-acc, .lnk { color: #3DF28F !important; }
  .t-rule, .rule { border-color: #1E2C25 !important; }
  .card { background: #16221C !important; border-color: #2C4237 !important; }
  .btn, .btn-cell { background: #3DF28F !important; }
  .btn-a { color: #04110A !important; }
  .analysis-body, .analysis-body p, .analysis-body li, .analysis-body td { color: #D6E3DB !important; }
  .analysis-body h1, .analysis-body h2, .analysis-body h3, .analysis-body h4, .analysis-body strong { color: #F1F8F4 !important; }
  .analysis-body a { color: #3DF28F !important; }
  .analysis-body hr { border-color: #1E2C25 !important; }
  .analysis-body blockquote { border-left-color: #2C4237 !important; color: #B3C4BA !important; }
`;

export const emailDarkModeCss = `
  @media (prefers-color-scheme: dark) {
    ${darkRules}
  }
  [data-ogsc] body, [data-ogsc] .page, [data-ogsc].page,
  [data-ogsb] body, [data-ogsb] .page, [data-ogsb].page { background: #0A0F0D !important; }
  [data-ogsc] .shell, [data-ogsc].shell,
  [data-ogsb] .shell, [data-ogsb].shell { background: #101915 !important; border-color: #1E2C25 !important; }
  [data-ogsc] .t-head, [data-ogsc].t-head { color: #F1F8F4 !important; }
  [data-ogsc] .t-body, [data-ogsc].t-body { color: #D6E3DB !important; }
  [data-ogsc] .t-soft, [data-ogsc].t-soft { color: #B3C4BA !important; }
  [data-ogsc] .t-muted, [data-ogsc].t-muted { color: #8AA397 !important; }
  [data-ogsc] .t-acc, [data-ogsc].t-acc,
  [data-ogsc] .lnk, [data-ogsc].lnk { color: #3DF28F !important; }
  [data-ogsc] .t-rule, [data-ogsc].t-rule,
  [data-ogsc] .rule, [data-ogsc].rule,
  [data-ogsb] .t-rule, [data-ogsb].t-rule,
  [data-ogsb] .rule, [data-ogsb].rule { border-color: #1E2C25 !important; }
  [data-ogsc] .card, [data-ogsc].card,
  [data-ogsb] .card, [data-ogsb].card { background: #16221C !important; border-color: #2C4237 !important; }
  [data-ogsc] .btn, [data-ogsc].btn,
  [data-ogsc] .btn-cell, [data-ogsc].btn-cell,
  [data-ogsb] .btn, [data-ogsb].btn,
  [data-ogsb] .btn-cell, [data-ogsb].btn-cell { background: #3DF28F !important; }
  [data-ogsc] .btn-a, [data-ogsc].btn-a { color: #04110A !important; }
  [data-ogsc] .analysis-body, [data-ogsc].analysis-body,
  [data-ogsc] .analysis-body p, [data-ogsc] .analysis-body li, [data-ogsc] .analysis-body td { color: #D6E3DB !important; }
  [data-ogsc] .analysis-body h1, [data-ogsc] .analysis-body h2, [data-ogsc] .analysis-body h3,
  [data-ogsc] .analysis-body h4, [data-ogsc] .analysis-body strong { color: #F1F8F4 !important; }
  [data-ogsc] .analysis-body a { color: #3DF28F !important; }
  [data-ogsc] .analysis-body hr { border-color: #1E2C25 !important; }
  [data-ogsc] .analysis-body blockquote { border-left-color: #2C4237 !important; color: #B3C4BA !important; }
`;

export const emailResponsiveCss = `
  @media only screen and (max-width: 620px) {
    .pad, .dark { padding-left: 20px !important; padding-right: 20px !important; }
    .shell-cell { padding: 0 !important; }
    .h1 { font-size: 21px !important; line-height: 27px !important; }
  }
`;

export const emailAnalysisCss = `
  .analysis-body a { color: #0A7A47; }
  .analysis-body h1, .analysis-body h2, .analysis-body h3, .analysis-body h4 {
    font-family: 'SFMono-Regular',Menlo,Consolas,'Liberation Mono','Courier New',monospace;
    color: #1A2620;
  }
`;
