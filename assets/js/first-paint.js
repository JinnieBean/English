/* What must be in place when a page is first shown, so that the glass bars look the
 * same before and after a change of page. Loaded in <head> with blocking="render": the browser
 * holds the first paint until this has run (browsers without that show it a moment later).
 * Keep it small, and never import anything that comes from the network. */
import { bendRim, initBarGlass } from './tab-lens.js';

const sidebar = document.querySelector('.sidebar');
if (sidebar) initBarGlass(sidebar, window.matchMedia('(max-width: 768px)'));
document.querySelectorAll('.unit-subnav, .zh-switch').forEach(bendRim);
