// RDL Report Editor. The editor itself (layout, properties, data, find, checks, XML view, saving) is
// app/lib/rdl-editor.js, a plain-DOM engine mounted into this page; its styles are at the end of app.css.
import Component from '@glimmer/component';
import { modifier } from 'ember-modifier';
import ToolPage from '../tool-page';
import { mount } from 'bi-toolkit/lib/rdl-editor';

export default class RdlEditor extends Component {
  boot = modifier((el) => mount(el));

  <template>
    <ToolPage @title="RDL Report Editor" @steps={{7}} class="rdl-page">
      <:lead>Edit an SSRS report file (.rdl) in the browser, like Report Builder in a tab: move and size textboxes and tables, edit expressions, datasets, SQL and parameters, find and replace, run checks, or edit the XML, then save the file.</:lead>
      <:howto>
        <ol>
          <li><strong>Open .rdl</strong>, or drop a file on the page. A made-up sample report opens first so you can try it.</li>
          <li>Click to select, drag to move, pull the red handles to resize. Double-click a textbox to type in it. Right-click for more (insert rows and columns, merge cells, group rows, align).</li>
          <li><strong>Properties</strong> edits what's selected. <strong>Data</strong> (left) edits datasets and SQL, parameters and data sources; drag a field onto the page to place it.</li>
          <li><strong>Find</strong> searches text, expressions, SQL and settings, and can replace. <strong>Checks</strong> lists problems such as missing fields or parameters, overlaps and a body wider than the page.</li>
          <li><strong>XML</strong> shows the raw file for anything the editor doesn't cover. Apply checks it before it takes effect.</li>
          <li><strong>Save</strong> writes the .rdl. In Chrome and Edge it can save over the file you opened. Unsaved work is kept in this browser, so it's still there if you close the tab.</li>
          <li>Keys: Ctrl+Z / Ctrl+Y undo and redo, Ctrl+C / Ctrl+V copy and paste, Ctrl+D duplicate, Delete, arrow keys nudge (Shift resizes), Ctrl+S save.</li>
        </ol>
        <p>It edits the file only: it doesn't run reports or show live data. Charts, gauges, maps and subreports show as grey boxes; move and size them here, and edit their insides in the XML view. 2005-format reports can be moved and have their data edited only. Parts the editor doesn't know are kept as they are. Test a saved report on your report server before you rely on it.</p>
      </:howto>
      <:default>
        <div class="rdl-ed" {{this.boot}} data-test-rdl-editor></div>
      </:default>
    </ToolPage>
  </template>
}
