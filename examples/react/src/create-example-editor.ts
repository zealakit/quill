import { alignment } from "@zealakit/quill-plugin-alignment";
import { audio } from "@zealakit/quill-plugin-audio";
import { autolink } from "@zealakit/quill-plugin-autolink";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";
import { clipboard } from "@zealakit/quill-plugin-clipboard";
import { codeBlock } from "@zealakit/quill-plugin-code-block";
import { datagrid } from "@zealakit/quill-plugin-datagrid";
import { font } from "@zealakit/quill-plugin-font";
import { heading } from "@zealakit/quill-plugin-heading";
import { history } from "@zealakit/quill-plugin-history";
import { horizontalLine } from "@zealakit/quill-plugin-horizontal-line";
import { image, imageUpload } from "@zealakit/quill-plugin-image";
import { indent } from "@zealakit/quill-plugin-indent";
import { link } from "@zealakit/quill-plugin-link";
import { list } from "@zealakit/quill-plugin-list";
import { mergeField } from "@zealakit/quill-plugin-merge-field";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { pdf } from "@zealakit/quill-plugin-pdf";
import { placeholder } from "@zealakit/quill-plugin-placeholder";
import { removeFormat } from "@zealakit/quill-plugin-remove-format";
import { video } from "@zealakit/quill-plugin-video";
import {
  createResourceStoreManager,
  createTransaction,
  definePlugin,
  extractSlice,
  pointToPos,
  resourceStore,
} from "@zealakit/quill";
import type { EditorState, Mark, QuillNode } from "@zealakit/quill";
import { createQuillEditor } from "@zealakit/quill-react";
import { loadExamplePdf } from "./mock-pdf.js";
import { mockUploadAdapter, reportUploadError } from "./mock-upload.js";

const INITIAL_CONTENT = `
<h2>Zealakit Quill — Full-Featured React Demo</h2>
<p>A headless rich text editor with a <strong>React</strong> adapter built directly on
<code>@zealakit/ui-engine</code>. Select some text and try <em>italic</em>,
<u>underline</u>, a <a href="https://example.com">link</a> or a colour.</p>
<ul>
  <li>Bold, italic, underline, strike, inline code, colours and highlights</li>
  <li>Headings, quotes, code blocks, lists, alignment, indent and tables</li>
  <li>Images (with upload progress &amp; retry), video, audio, PDF previews and embedded Data Grids</li>
</ul>
<blockquote><p>Every floating surface is an engine layer, not a bespoke popover.</p></blockquote>
<pre><code>const editor = createQuillEditor({ plugins: [paragraph(), heading(), datagrid()] });</code></pre>
<ol>
  <li>Open the colour popover and pick a swatch.</li>
  <li>Right-click inside a table for the row/column menu.</li>
  <li>Use the media, PDF, and Data Grid buttons in the toolbar to insert rich embeds.</li>
</ol>
<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAABaCAIAAACwpMoFAAAcOklEQVR42jXC5RIFAECQ2fs4t7u7u7vzv92uu8ba3V2IiIgIiIiIiIjoquvatT6MM9+d78wJBH/F//oOOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBX/m/vkMOM+KoY4w74SRTTjvDrHPOs+CiSyy74iprrrvBpltus+Oue+x74CFHHnvCqWeec+GlV1x74y133vvAo08+8+Krb7z74SdffvvDQPBX/f/fIYcZcdQxxp1wkimnnWHWOedZcNElll1xlTXX3WDTLbfZcdc99j3wkCOPPeHUM8+58NIrrr3xljvvfeDRJ5958dU33v3wky+//WEg+Kv/53fIYUYcdYxxJ5xkymlnmHXOeRZcdIllV1xlzXU32HTLbXbcdY99DzzkyGNPOPXMcy689Iprb7zlznsfePTJZ1589Y13P/zky29/GAj+mv/5HXKYEUcdY9wJJ5ly2hlmnXOeBRddYtkVV1lz3Q023XKbHXfdY98DDzny2BNOPfOcCy+94tobb7nz3gceffKZF199490PP/ny2x8Ggr/2f3yHHGbEUccYd8JJppx2hlnnnGfBRZdYdsVV1lx3g0233GbHXffY98BDjjz2hFPPPOfCS6+49sZb7rz3gUeffObFV99498NPvvz2h4Hgr/vv3yGHGXHUMcadcJIpp51h1jnnWXDRJZZdcZU1191g0y232XHXPfY98JAjjz3h1DPPufDSK6698ZY7733g0SefefHVN9798JMvv/1hIPjr//t3yGFGHHWMcSecZMppZ5h1znkWXHSJZVdcZc11N9h0y2123HWPfQ885MhjTzj1zHMuvPSKa2+85c57H3j0yWdefPWNdz/85MtvfxgI/ob/9h1ymBFHHWPcCSeZctoZZp1zngUXXWLZFVdZc90NNt1ymx133WPfAw858tgTTj3znAsvveLaG2+5894HHn3ymRdffePdDz/58tsfBoK/8b9+hxxmxFHHGHfCSaacdoZZ55xnwUWXWHbFVdZcd4NNt9xmx1332PfAQ4489oRTzzznwkuvuPbGW+6894FHn3zmxVffePfDT7789oeB4G/6r98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4m//Ld8hhRhx1jHEnnGTKaWeYdc55Flx0iWVXXGXNdTfYdMttdtx1j30PPOTIY0849cxzLrz0imtvvOXOex949MlnXnz1jXc//OTLb38YCP6W//wdcpgRRx1j3AknmXLaGWadc54FF11i2RVXWXPdDTbdcpsdd91j3wMPOfLYE04985wLL73i2htvufPeBx598pkXX33j3Q8/+fLbHwaCv/U/f4ccZsRRxxh3wkmmnHaGWeecZ8FFl1h2xVXWXHeDTbfcZsdd99j3wEOOPPaEU88858JLr7j2xlvuvPeBR5985sVX33j3w0++/PaHgeD/8Z++Qw4z4qhjjDvhJFNOO8Osc86z4KJLLLviKmuuu8GmW26z46577HvgIUcee8KpZ55z4aVXXHvjLXfe+8CjTz7z4qtvvPvhJ19++8NA8Lf9x++Qw4w46hjjTjjJlNPOMOuc8yy46BLLrrjKmutusOmW2+y46x77HnjIkceecOqZ51x46RXX3njLnfc+8OiTz7z46hvvfvjJl9/+MBD8P//jd8hhRhx1jHEnnGTKaWeYdc55Flx0iWVXXGXNdTfYdMttdtx1j30PPOTIY0849cxzLrz0imtvvOXOex949MlnXnz1jXc//OTLb38YCP5f/+E75DAjjjrGuBNOMuW0M8w65zwLLrrEsiuusua6G2y65TY77rrHvgcecuSxJ5x65jkXXnrFtTfecue9Dzz65DMvvvrGux9+8uW3PwwEf/u//w45zIijjjHuhJNMOe0Ms845z4KLLrHsiqusue4Gm265zY677rHvgYcceewJp555zoWXXnHtjbfcee8Djz75zIuvvvHuh598+e0PA8Hf8e+/Qw4z4qhjjDvhJFNOO8Osc86z4KJLLLviKmuuu8GmW26z46577HvgIUcee8KpZ55z4aVXXHvjLXfe+8CjTz7z4qtvvPvhJ19++8NA8Hf+f98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4u/7dd8hhRhx1jHEnnGTKaWeYdc55Flx0iWVXXGXNdTfYdMttdtx1j30PPOTIY0849cxzLrz0imtvvOXOex949MlnXnz1jXc//OTLb38YCP7f/+475DAjjjrGuBNOMuW0M8w65zwLLrrEsiuusua6G2y65TY77rrHvgcecuSxJ5x65jkXXnrFtTfecue9Dzz65DMvvvrGux9+8uW3PwwEf/f/+x1ymBFHHWPcCSeZctoZZp1zngUXXWLZFVdZc90NNt1ymx133WPfAw858tgTTj3znAsvveLaG2+5894HHn3ymRdffePdDz/58tsfBoK/599+hxxmxFHHGHfCSaacdoZZ55xnwUWXWHbFVdZcd4NNt9xmx1332PfAQ4489oRTzzznwkuvuPbGW+6894FHn3zmxVffePfDT7789oeB4O/9t98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4+/7Nd8hhRhx1jHEnnGTKaWeYdc55Flx0iWVXXGXNdTfYdMttdtx1j30PPOTIY0849cxzLrz0imtvvOXOex949MlnXnz1jXc//OTLb38YCP7+f/0dcpgRRx1j3AknmXLaGWadc54FF11i2RVXWXPdDTbdcpsdd91j3wMPOfLYE04985wLL73i2htvufPeBx598pkXX33j3Q8/+fLbHwaCf+Bff4ccZsRRxxh3wkmmnHaGWeecZ8FFl1h2xVXWXHeDTbfcZsdd99j3wEOOPPaEU88858JLr7j2xlvuvPeBR5985sVX33j3w0++/PaHgeAf/H++Qw4z4qhjjDvhJFNOO8Osc86z4KJLLLviKmuuu8GmW26z46577HvgIUcee8KpZ55z4aVXXHvjLXfe+8CjTz7z4qtvvPvhJ19++8NA8A/9q++Qw4w46hjjTjjJlNPOMOuc8yy46BLLrrjKmutusOmW2+y46x77HnjIkceecOqZ51x46RXX3njLnfc+8OiTz7z46hvvfvjJl9/+MBD8w//qO+QwI446xrgTTjLltDPMOuc8Cy66xLIrrrLmuhtsuuU2O+66x74HHnLksSeceuY5F156xbU33nLnvQ88+uQzL776xrsffvLltz8MBP/Iv/wOOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBP/rL3yGHGXHUMcadcJIpp51h1jnnWXDRJZZdcZU1191g0y232XHXPfY98JAjjz3h1DPPufDSK6698ZY7733g0SefefHVN9798JMvv/1hIPjHfvk75DAjjjrGuBNOMuW0M8w65zwLLrrEsiuusua6G2y65TY77rrHvgcecuSxJ5x65jkXXnrFtTfecue9Dzz65DMvvvrGux9+8uW3PwwE//i/+A45zIijjjHuhJNMOe0Ms845z4KLLrHsiqusue4Gm265zY677rHvgYcceewJp555zoWXXnHtjbfcee8Djz75zIuvvvHuh598+e0PA8E/8UvfIYcZcdQxxp1wkimnnWHWOedZcNElll1xlTXX3WDTLbfZcdc99j3wkCOPPeHUM8+58NIrrr3xljvvfeDRJ5958dU33v3wky+//WEg+Cd/6TvkMCOOOsa4E04y5bQzzDrnPAsuusSyK66y5robbLrlNjvuuse+Bx5y5LEnnHrmORdeesW1N95y570PPPrkMy+++sa7H37y5bc/DAT/1D//DjnMiKOOMe6Ek0w57QyzzjnPgosuseyKq6y57gabbrnNjrvuse+Bhxx57AmnnnnOhZdece2Nt9x57wOPPvnMi6++8e6Hn3z57Q8DwT/9i98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4Z37xO+QwI446xrgTTjLltDPMOuc8Cy66xLIrrrLmuhtsuuU2O+66x74HHnLksSeceuY5F156xbU33nLnvQ88+uQzL776xrsffvLltz8MBP/sP/sOOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBP/cL3yGHGXHUMcadcJIpp51h1jnnWXDRJZZdcZU1191g0y232XHXPfY98JAjjz3h1DPPufDSK6698ZY7733g0SefefHVN9798JMvv/1hIPjnf+E75DAjjjrGuBNOMuW0M8w65zwLLrrEsiuusua6G2y65TY77rrHvgcecuSxJ5x65jkXXnrFtTfecue9Dzz65DMvvvrGux9+8uW3PwwE/8I//Q45zIijjjHuhJNMOe0Ms845z4KLLrHsiqusue4Gm265zY677rHvgYcceewJp555zoWXXnHtjbfcee8Djz75zIuvvvHuh598+e0PA8G/+PPfIYcZcdQxxp1wkimnnWHWOedZcNElll1xlTXX3WDTLbfZcdc99j3wkCOPPeHUM8+58NIrrr3xljvvfeDRJ5958dU33v3wky+//WEg+Jd+/jvkMCOOOsa4E04y5bQzzDrnPAsuusSyK66y5robbLrlNjvuuse+Bx5y5LEnnHrmORdeesW1N95y570PPPrkMy+++sa7H37y5bc/DAT/8j/5DjnMiKOOMe6Ek0w57QyzzjnPgosuseyKq6y57gabbrnNjrvuse+Bhxx57AmnnnnOhZdece2Nt9x57wOPPvnMi6++8e6Hn3z57Q8Dwb/yc98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4V3/uO+QwI446xrgTTjLltDPMOuc8Cy66xLIrrrLmuhtsuuU2O+66x74HHnLksSeceuY5F156xbU33nLnvQ88+uQzL776xrsffvLltz8MBP/aP/4OOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBv/6z3yGHGXHUMcadcJIpp51h1jnnWXDRJZZdcZU1191g0y232XHXPfY98JAjjz3h1DPPufDSK6698ZY7733g0SefefHVN9798JMvv/1hIPgDP/sdcpgRRx1j3AknmXLaGWadc54FF11i2RVXWXPdDTbdcpsdd91j3wMPOfLYE04985wLL73i2htvufPeBx598pkXX33j3Q8/+fLbHwaCf+MffYccZsRRxxh3wkmmnHaGWeecZ8FFl1h2xVXWXHeDTbfcZsdd99j3wEOOPPaEU88858JLr7j2xlvuvPeBR5985sVX33j3w0++/PaHgeAP/sx3yGFGHHWMcSecZMppZ5h1znkWXHSJZVdcZc11N9h0y2123HWPfQ885MhjTzj1zHMuvPSKa2+85c57H3j0yWdefPWNdz/85MtvfxgI/s2f+Q45zIijjjHuhJNMOe0Ms845z4KLLrHsiqusue4Gm265zY677rHvgYcceewJp555zoWXXnHtjbfcee8Djz75zIuvvvHuh598+e0PA8Ef+offIYcZcdQxxp1wkimnnWHWOedZcNElll1xlTXX3WDTLbfZcdc99j3wkCOPPeHUM8+58NIrrr3xljvvfeDRJ5958dU33v3wky+//WEg+Ld++jvkMCOOOsa4E04y5bQzzDrnPAsuusSyK66y5robbLrlNjvuuse+Bx5y5LEnnHrmORdeesW1N95y570PPPrkMy+++sa7H37y5bc/DAR/+Ke/Qw4z4qhjjDvhJFNOO8Osc86z4KJLLLviKmuuu8GmW26z46577HvgIUcee8KpZ55z4aVXXHvjLXfe+8CjTz7z4qtvvPvhJ19++8NA8G//g++Qw4w46hjjTjjJlNPOMOuc8yy46BLLrrjKmutusOmW2+y46x77HnjIkceecOqZ51x46RXX3njLnfc+8OiTz7z46hvvfvjJl9/+MBD8kZ/6DjnMiKOOMe6Ek0w57QyzzjnPgosuseyKq6y57gabbrnNjrvuse+Bhxx57AmnnnnOhZdece2Nt9x57wOPPvnMi6++8e6Hn3z57Q8Dwb/zU98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4o3//O+QwI446xrgTTjLltDPMOuc8Cy66xLIrrrLmuhtsuuU2O+66x74HHnLksSeceuY5F156xbU33nLnvQ88+uQzL776xrsffvLltz8MBP/uT36HHGbEUccYd8JJppx2hlnnnGfBRZdYdsVV1lx3g0233GbHXffY98BDjjz2hFPPPOfCS6+49sZb7rz3gUeffObFV99498NPvvz2h4Hgj/3kd8hhRhx1jHEnnGTKaWeYdc55Flx0iWVXXGXNdTfYdMttdtx1j30PPOTIY0849cxzLrz0imtvvOXOex949MlnXnz1jXc//OTLb38YCP69n/gOOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBH//x75DDjDjqGONOOMmU084w65zzLLjoEsuuuMqa626w6Zbb7LjrHvseeMiRx55w6pnnXHjpFdfeeMud9z7w6JPPvPjqG+9++MmX3/4wEPyJH/8OOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBn/x73yGHGXHUMcadcJIpp51h1jnnWXDRJZZdcZU1191g0y232XHXPfY98JAjjz3h1DPPufDSK6698ZY7733g0SefefHVN9798JMvv/1hIPj3f+w75DAjjjrGuBNOMuW0M8w65zwLLrrEsiuusua6G2y65TY77rrHvgcecuSxJ5x65jkXXnrFtTfecue9Dzz65DMvvvrGux9+8uW3PwwEf+rHvkMOM+KoY4w74SRTTjvDrHPOs+CiSyy74iprrrvBpltus+Oue+x74CFHHnvCqWeec+GlV1x74y133vvAo08+8+Krb7z74SdffvvDQPAf/N3vkMOMOOoY4044yZTTzjDrnPMsuOgSy664yprrbrDpltvsuOse+x54yJHHnnDqmedceOkV1954y533PvDok8+8+Oob7374yZff/jAQ/Okf/Q45zIijjjHuhJNMOe0Ms845z4KLLrHsiqusue4Gm265zY677rHvgYcceewJp555zoWXXnHtjbfcee8Djz75zIuvvvHuh598+e0PA8F/+KPfIYcZcdQxxp1wkimnnWHWOedZcNElll1xlTXX3WDTLbfZcdc99j3wkCOPPeHUM8+58NIrrr3xljvvfeDRJ5958dU33v3wky+//WEg+DN/5zvkMCOOOsa4E04y5bQzzDrnPAsuusSyK66y5robbLrlNjvuuse+Bx5y5LEnnHrmORdeesW1N95y570PPPrkMy+++sa7H37y5bc/DAT/0Y98hxxmxFHHGHfCSaacdoZZ55xnwUWXWHbFVdZcd4NNt9xmx1332PfAQ4489oRTzzznwkuvuPbGW+6894FHn3zmxVffePfDT7789oeB4M/+yHfIYUYcdYxxJ5xkymlnmHXOeRZcdIllV1xlzXU32HTLbXbcdY99DzzkyGNPOPXMcy689Iprb7zlznsfePTJZ1589Y13P/zky29/GAj+47/9HXKYEUcdY9wJJ5ly2hlmnXOeBRddYtkVV1lz3Q023XKbHXfdY98DDzny2BNOPfOcCy+94tobb7nz3gceffKZF199490PP/ny2x8Ggj/3w98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4T374O+QwI446xrgTTjLltDPMOuc8Cy66xLIrrrLmuhtsuuU2O+66x74HHnLksSeceuY5F156xbU33nLnvQ88+uQzL776xrsffvLltz8MBH/+b32HHGbEUccYd8JJppx2hlnnnGfBRZdYdsVV1lx3g0233GbHXffY98BDjjz2hFPPPOfCS6+49sZb7rz3gUeffObFV99498NPvvz2h4HgP/2h75DDjDjqGONOOMmU084w65zzLLjoEsuuuMqa626w6Zbb7LjrHvseeMiRx55w6pnnXHjpFdfeeMud9z7w6JPPvPjqG+9++MmX3/4wEPyFH/oOOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBf/Y3v0MOM+KoY4w74SRTTjvDrHPOs+CiSyy74iprrrvBpltus+Oue+x74CFHHnvCqWeec+GlV1x74y133vvAo08+8+Krb7z74SdffvvDQPAXf/A75DAjjjrGuBNOMuW0M8w65zwLLrrEsiuusua6G2y65TY77rrHvgcecuSxJ5x65jkXXnrFtTfecue9Dzz65DMvvvrGux9+8uW3PwwE//kPfoccZsRRxxh3wkmmnHaGWeecZ8FFl1h2xVXWXHeDTbfcZsdd99j3wEOOPPaEU88858JLr7j2xlvuvPeBR5985sVX33j3w0++/PaHgeAv/Y3vkMOMOOoY4044yZTTzjDrnPMsuOgSy664yprrbrDpltvsuOse+x54yJHHnnDqmedceOkV1954y533PvDok8+8+Oob7374yZff/jAQ/Bc/8B1ymBFHHWPcCSeZctoZZp1zngUXXWLZFVdZc90NNt1ymx133WPfAw858tgTTj3znAsvveLaG2+5894HHn3ymRdffePdDz/58tsfBoK//APfIYcZcdQxxp1wkimnnWHWOedZcNElll1xlTXX3WDTLbfZcdc99j3wkCOPPeHUM8+58NIrrr3xljvvfeDRJ5958dU33v3wky+//WEg+C//+nfIYUYcdYxxJ5xkymlnmHXOeRZcdIllV1xlzXU32HTLbXbcdY99DzzkyGNPOPXMcy689Iprb7zlznsfePTJZ1589Y13P/zky29/+L8Bak4bTg+KTSoAAAAASUVORK5CYII=" alt="Sample gradient" width="160" height="90">
<div data-quill-embed="datagrid" data-grid-id="demo_grid" data-grid-payload='{"gridId":"demo_grid","columns":[{"id":"feature","header":"Feature","width":140},{"id":"shortcut","header":"Shortcut","width":120},{"id":"status","header":"Status","width":100}],"rows":[{"id":"r1","cells":{"feature":"Bold","shortcut":"Mod+B","status":"Ready"}},{"id":"r2","cells":{"feature":"Lists","shortcut":"Mod+Shift+8","status":"Ready"}}]}'></div>
`;

/** Example inline custom mark plugin authored in userland with zero core changes. */
const customHighlightPlugin = definePlugin(() => ({
  name: "custom-highlight",
  schema: {
    marks: {
      custom_highlight: {},
    },
  },
  upcast: [{ tag: "mark", mark: "custom_highlight" }],
  downcastMarks: {
    custom_highlight: () => ({
      tag: "mark",
      attrs: {
        style: "background-color: #fef08a; padding: 0 2px; border-radius: 2px;",
      },
    }),
  },
  sanitize: {
    tags: ["mark"],
  },
  commands: {
    "customHighlight.toggle": {
      canRun: (state: EditorState) =>
        !state.readOnly && state.selection.kind === "text",
      run: (ctx) => {
        if (ctx.state.readOnly || ctx.state.selection.kind !== "text") {
          return false;
        }
        const from = pointToPos(
          ctx.state.doc,
          ctx.state.selection.anchor,
          ctx.schema,
        );
        const to = pointToPos(
          ctx.state.doc,
          ctx.state.selection.focus,
          ctx.schema,
        );
        const start = Math.min(from, to);
        const end = Math.max(from, to);
        if (start === end) {
          const current = ctx.state.storedMarks ?? [];
          const active = current.some(
            (m: Mark) => m.type === "custom_highlight",
          );
          const nextMarks = active
            ? current.filter((m: Mark) => m.type !== "custom_highlight")
            : [...current, { type: "custom_highlight", attrs: {} }];
          return ctx.dispatch(
            createTransaction()
              .setStoredMarks(nextMarks)
              .setMeta({ origin: "command" })
              .build(),
          );
        }
        const hasCustomHighlight = (nodes: readonly QuillNode[]): boolean =>
          nodes.some((n) =>
            n.type === "text"
              ? (n.marks ?? []).some((m: Mark) => m.type === "custom_highlight")
              : hasCustomHighlight(n.content),
          );
        const slice = extractSlice(ctx.state.doc, start, end, {
          schema: ctx.schema,
          nextId: () => "tmp",
        });
        const mark: Mark = { type: "custom_highlight", attrs: {} };
        const tx = createTransaction().setMeta({ origin: "command" });
        if (hasCustomHighlight(slice)) {
          tx.removeMark(start, end, mark);
        } else {
          tx.addMark(start, end, mark);
        }
        return ctx.dispatch(tx.build());
      },
      active: (state: EditorState) =>
        state.selection.kind === "text" &&
        (state.storedMarks ?? []).some(
          (m: Mark) => m.type === "custom_highlight",
        ),
    },
  },
  toolbar: [
    {
      command: "customHighlight.toggle",
      label: "Custom highlight",
      icon: "✦",
      group: "custom",
    },
  ],
}));

/** Shared resource store manager for cloud/VPS media and PDF uploads. */
export const resourceStoreManager = createResourceStoreManager();

/** The demo editor is created once, outside React's render phase (`NQ11`). */
export const editor = createQuillEditor({
  plugins: [
    paragraph(),
    heading(),
    basicStyles(),
    font(),
    customHighlightPlugin(),
    removeFormat(),
    blockQuote(),
    codeBlock(),
    horizontalLine(),
    alignment(),
    indent({ types: ["paragraph", "heading"] }),
    list(),
    mergeField({
      fields: [
        { key: "guest.title", label: "Title", group: "Guest information" },
        { key: "guest.name", label: "Name", group: "Guest information" },
        {
          key: "guest.lastName",
          label: "Last name",
          group: "Guest information",
        },
        {
          key: "guest.discount",
          label: "Guest discount",
          group: "Guest information",
        },
        {
          key: "guest.roomPhoto",
          label: "Hotel room photo",
          group: "Guest information",
        },
      ],
    }),
    link(),
    autolink(),
    resourceStore({ manager: resourceStoreManager }),
    image({
      allowDataImage: true,
      resizable: true,
      resourceStore: resourceStoreManager,
      uploadAdapter: mockUploadAdapter,
    }),
    imageUpload({
      adapter: mockUploadAdapter,
      resourceStore: resourceStoreManager,
      allowBase64Fallback: false,
      onError: (error) => reportUploadError(error.message),
    }),
    video(),
    audio(),
    pdf({ embedRuntime: { loadPdf: loadExamplePdf } }),
    datagrid(),
    history(),
    placeholder({ placeholder: "Start writing…" }),
    clipboard(),
  ],
  content: INITIAL_CONTENT,
});
