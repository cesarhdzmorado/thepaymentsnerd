// Shared dark-mode CSS for every email template.
// React Email inlines styles, so these overrides use !important.
// [data-ogsc] / [data-ogsb] are Outlook.com's dark-mode hooks.
const darkRules = `
  .bg-page { background-color: #0A0F0D !important; }
  .bg-body { background-color: #101915 !important; }
  .t-head { color: #F1F8F4 !important; }
  .t-body { color: #D6E3DB !important; }
  .t-soft { color: #B3C4BA !important; }
  .t-muted { color: #7C968A !important; }
  .lnk { color: #3DF28F !important; }
  .rule { border-color: #1E2C25 !important; }
  .btn-cell { background-color: #3DF28F !important; }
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
  [data-ogsc] .bg-page, [data-ogsc].bg-page,
  [data-ogsb] .bg-page, [data-ogsb].bg-page { background-color: #0A0F0D !important; }
  [data-ogsc] .bg-body, [data-ogsc].bg-body,
  [data-ogsb] .bg-body, [data-ogsb].bg-body { background-color: #101915 !important; }
  [data-ogsc] .t-head, [data-ogsc].t-head { color: #F1F8F4 !important; }
  [data-ogsc] .t-body, [data-ogsc].t-body { color: #D6E3DB !important; }
  [data-ogsc] .t-soft, [data-ogsc].t-soft { color: #B3C4BA !important; }
  [data-ogsc] .t-muted, [data-ogsc].t-muted { color: #7C968A !important; }
  [data-ogsc] .lnk, [data-ogsc].lnk { color: #3DF28F !important; }
  [data-ogsc] .rule, [data-ogsc].rule,
  [data-ogsb] .rule, [data-ogsb].rule { border-color: #1E2C25 !important; }
  [data-ogsc] .btn-cell, [data-ogsc].btn-cell,
  [data-ogsb] .btn-cell, [data-ogsb].btn-cell { background-color: #3DF28F !important; }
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
    .container { width: 100% !important; }
    .px { padding-left: 20px !important; padding-right: 20px !important; }
    .hdr-img { width: 220px !important; }
    .h1 { font-size: 22px !important; line-height: 29px !important; }
  }
`;
