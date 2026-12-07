import { alignment } from "@zealakit/quill-plugin-alignment";
import { basicStyles } from "@zealakit/quill-plugin-basic-styles";
import { blockQuote } from "@zealakit/quill-plugin-block-quote";
import { codeBlock } from "@zealakit/quill-plugin-code-block";
import { datagrid } from "@zealakit/quill-plugin-datagrid";
import { font } from "@zealakit/quill-plugin-font";
import { heading } from "@zealakit/quill-plugin-heading";
import { history } from "@zealakit/quill-plugin-history";
import { horizontalLine } from "@zealakit/quill-plugin-horizontal-line";
import { image } from "@zealakit/quill-plugin-image";
import { indent } from "@zealakit/quill-plugin-indent";
import { link } from "@zealakit/quill-plugin-link";
import { list } from "@zealakit/quill-plugin-list";
import { paragraph } from "@zealakit/quill-plugin-paragraph";
import { placeholder } from "@zealakit/quill-plugin-placeholder";
import {
  attachQuillBubble,
  attachQuillContent,
  attachQuillPopover,
  attachQuillRoot,
  attachQuillToolbar,
  attachQuillToolbarButton,
  createQuillEditor,
} from "@zealakit/quill-vanilla";
import type { AttachQuillToolbarButtonOptions } from "@zealakit/quill-vanilla";

const INITIAL_CONTENT = `
<h2>Zealakit Quill — Vanilla</h2>
<p>A headless editor assembled entirely with <code>attachQuill*</code> helpers.
Try <strong>bold</strong>, <em>italic</em>, <u>underline</u>, <s>strike</s> and
inline <code>code</code>. Select text and open the link popover.</p>
<blockquote><p>Every floating surface is an engine layer, not a bespoke popover.</p></blockquote>
<ul>
  <li>Headings, quotes and nested lists</li>
  <li>Undo and redo with <kbd>Mod+Z</kbd></li>
  <li>Read-only mode from the checkbox below</li>
</ul>
<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAABaCAIAAACwpMoFAAAcOklEQVR42jXC5RIFAECQ2fs4t7u7u7vzv92uu8ba3V2IiIgIiIiIiIjoquvatT6MM9+d78wJBH/F//oOOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBX/m/vkMOM+KoY4w74SRTTjvDrHPOs+CiSyy74iprrrvBpltus+Oue+x74CFHHnvCqWeec+GlV1x74y133vvAo08+8+Krb7z74SdffvvDQPBX/f/fIYcZcdQxxp1wkimnnWHWOedZcNElll1xlTXX3WDTLbfZcdc99j3wkCOPPeHUM8+58NIrrr3xljvvfeDRJ5958dU33v3wky+//WEg+Kv/53fIYUYcdYxxJ5xkymlnmHXOeRZcdIllV1xlzXU32HTLbXbcdY99DzzkyGNPOPXMcy689Iprb7zlznsfePTJZ1589Y13P/zky29/GAj+mv/5HXKYEUcdY9wJJ5ly2hlmnXOeBRddYtkVV1lz3Q023XKbHXfdY98DDzny2BNOPfOcCy+94tobb7nz3gceffKZF199490PP/ny2x8Ggr/2f3yHHGbEUccYd8JJppx2hlnnnGfBRZdYdsVV1lx3g0233GbHXffY98BDjjz2hFPPPOfCS6+49sZb7rz3gUeffObFV99498NPvvz2h4Hgr/vv3yGHGXHUMcadcJIpp51h1jnnWXDRJZZdcZU1191g0y232XHXPfY98JAjjz3h1DPPufDSK6698ZY7733g0SefefHVN9798JMvv/1hIPjr//t3yGFGHHWMcSecZMppZ5h1znkWXHSJZVdcZc11N9h0y2123HWPfQ885MhjTzj1zHMuvPSKa2+85c57H3j0yWdefPWNdz/85MtvfxgI/ob/9h1ymBFHHWPcCSeZctoZZp1zngUXXWLZFVdZc90NNt1ymx133WPfAw858tgTTj3znAsvveLaG2+5894HHn3ymRdffePdDz/58tsfBoK/8b9+hxxmxFHHGHfCSaacdoZZ55xnwUWXWHbFVdZcd4NNt9xmx1332PfAQ4489oRTzzznwkuvuPbGW+6894FHn3zmxVffePfDT7789oeB4G/6r98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4m//Ld8hhRhx1jHEnnGTKaWeYdc55Flx0iWVXXGXNdTfYdMttdtx1j30PPOTIY0849cxzLrz0imtvvOXOex949MlnXnz1jXc//OTLb38YCP6W//wdcpgRRx1j3AknmXLaGWadc54FF11i2RVXWXPdDTbdcpsdd91j3wMPOfLYE04985wLL73i2htvufPeBx598pkXX33j3Q8/+fLbHwaCv/U/f4ccZsRRxxh3wkmmnHaGWeecZ8FFl1h2xVXWXHeDTbfcZsdd99j3wEOOPPaEU88858JLr7j2xlvuvPeBR5985sVX33j3w0++/PaHgeD/8Z++Qw4z4qhjjDvhJFNOO8Osc86z4KJLLLviKmuuu8GmW26z46577HvgIUcee8KpZ55z4aVXXHvjLXfe+8CjTz7z4qtvvPvhJ19++8NA8Lf9x++Qw4w46hjjTjjJlNPOMOuc8yy46BLLrrjKmutusOmW2+y46x77HnjIkceecOqZ51x46RXX3njLnfc+8OiTz7z46hvvfvjJl9/+MBD8P//jd8hhRhx1jHEnnGTKaWeYdc55Flx0iWVXXGXNdTfYdMttdtx1j30PPOTIY0849cxzLrz0imtvvOXOex949MlnXnz1jXc//OTLb38YCP5f/+E75DAjjjrGuBNOMuW0M8w65zwLLrrEsiuusua6G2y65TY77rrHvgcecuSxJ5x65jkXXnrFtTfecue9Dzz65DMvvvrGux9+8uW3PwwEf/u//w45zIijjjHuhJNMOe0Ms845z4KLLrHsiqusue4Gm265zY677rHvgYcceewJp555zoWXXnHtjbfcee8Djz75zIuvvvHuh598+e0PA8Hf8e+/Qw4z4qhjjDvhJFNOO8Osc86z4KJLLLviKmuuu8GmW26z46577HvgIUcee8KpZ55z4aVXXHvjLXfe+8CjTz7z4qtvvPvhJ19++8NA8Hf+f98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4u/7dd8hhRhx1jHEnnGTKaWeYdc55Flx0iWVXXGXNdTfYdMttdtx1j30PPOTIY0849cxzLrz0imtvvOXOex949MlnXnz1jXc//OTLb38YCP7f/+475DAjjjrGuBNOMuW0M8w65zwLLrrEsiuusua6G2y65TY77rrHvgcecuSxJ5x65jkXXnrFtTfecue9Dzz65DMvvvrGux9+8uW3PwwEf/f/+x1ymBFHHWPcCSeZctoZZp1zngUXXWLZFVdZc90NNt1ymx133WPfAw858tgTTj3znAsvveLaG2+5894HHn3ymRdffePdDz/58tsfBoK/599+hxxmxFHHGHfCSaacdoZZ55xnwUWXWHbFVdZcd4NNt9xmx1332PfAQ4489oRTzzznwkuvuPbGW+6894FHn3zmxVffePfDT7789oeB4O/9t98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4+/7Nd8hhRhx1jHEnnGTKaWeYdc55Flx0iWVXXGXNdTfYdMttdtx1j30PPOTIY0849cxzLrz0imtvvOXOex949MlnXnz1jXc//OTLb38YCP7+f/0dcpgRRx1j3AknmXLaGWadc54FF11i2RVXWXPdDTbdcpsdd91j3wMPOfLYE04985wLL73i2htvufPeBx598pkXX33j3Q8/+fLbHwaCf+Bff4ccZsRRxxh3wkmmnHaGWeecZ8FFl1h2xVXWXHeDTbfcZsdd99j3wEOOPPaEU88858JLr7j2xlvuvPeBR5985sVX33j3w0++/PaHgeAf/H++Qw4z4qhjjDvhJFNOO8Osc86z4KJLLLviKmuuu8GmW26z46577HvgIUcee8KpZ55z4aVXXHvjLXfe+8CjTz7z4qtvvPvhJ19++8NA8A/9q++Qw4w46hjjTjjJlNPOMOuc8yy46BLLrrjKmutusOmW2+y46x77HnjIkceecOqZ51x46RXX3njLnfc+8OiTz7z46hvvfvjJl9/+MBD8w//qO+QwI446xrgTTjLltDPMOuc8Cy66xLIrrrLmuhtsuuU2O+66x74HHnLksSeceuY5F156xbU33nLnvQ88+uQzL776xrsffvLltz8MBP/Iv/wOOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBP/rL3yGHGXHUMcadcJIpp51h1jnnWXDRJZZdcZU1191g0y232XHXPfY98JAjjz3h1DPPufDSK6698ZY7733g0SefefHVN9798JMvv/1hIPjHfvk75DAjjjrGuBNOMuW0M8w65zwLLrrEsiuusua6G2y65TY77rrHvgcecuSxJ5x65jkXXnrFtTfecue9Dzz65DMvvvrGux9+8uW3PwwE//i/+A45zIijjjHuhJNMOe0Ms845z4KLLrHsiqusue4Gm265zY677rHvgYcceewJp555zoWXXnHtjbfcee8Djz75zIuvvvHuh598+e0PA8E/8UvfIYcZcdQxxp1wkimnnWHWOedZcNElll1xlTXX3WDTLbfZcdc99j3wkCOPPeHUM8+58NIrrr3xljvvfeDRJ5958dU33v3wky+//WEg+Cd/6TvkMCOOOsa4E04y5bQzzDrnPAsuusSyK66y5robbLrlNjvuuse+Bx5y5LEnnHrmORdeesW1N95y570PPPrkMy+++sa7H37y5bc/DAT/1D//DjnMiKOOMe6Ek0w57QyzzjnPgosuseyKq6y57gabbrnNjrvuse+Bhxx57AmnnnnOhZdece2Nt9x57wOPPvnMi6++8e6Hn3z57Q8DwT/9i98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4Z37xO+QwI446xrgTTjLltDPMOuc8Cy66xLIrrrLmuhtsuuU2O+66x74HHnLksSeceuY5F156xbU33nLnvQ88+uQzL776xrsffvLltz8MBP/sP/sOOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBP/cL3yGHGXHUMcadcJIpp51h1jnnWXDRJZZdcZU1191g0y232XHXPfY98JAjjz3h1DPPufDSK6698ZY7733g0SefefHVN9798JMvv/1hIPjnf+E75DAjjjrGuBNOMuW0M8w65zwLLrrEsiuusua6G2y65TY77rrHvgcecuSxJ5x65jkXXnrFtTfecue9Dzz65DMvvvrGux9+8uW3PwwE/8I//Q45zIijjjHuhJNMOe0Ms845z4KLLrHsiqusue4Gm265zY677rHvgYcceewJp555zoWXXnHtjbfcee8Djz75zIuvvvHuh598+e0PA8G/+PPfIYcZcdQxxp1wkimnnWHWOedZcNElll1xlTXX3WDTLbfZcdc99j3wkCOPPeHUM8+58NIrrr3xljvvfeDRJ5958dU33v3wky+//WEg+Jd+/jvkMCOOOsa4E04y5bQzzDrnPAsuusSyK66y5robbLrlNjvuuse+Bx5y5LEnnHrmORdeesW1N95y570PPPrkMy+++sa7H37y5bc/DAT/8j/5DjnMiKOOMe6Ek0w57QyzzjnPgosuseyKq6y57gabbrnNjrvuse+Bhxx57AmnnnnOhZdece2Nt9x57wOPPvnMi6++8e6Hn3z57Q8Dwb/yc98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4V3/uO+QwI446xrgTTjLltDPMOuc8Cy66xLIrrrLmuhtsuuU2O+66x74HHnLksSeceuY5F156xbU33nLnvQ88+uQzL776xrsffvLltz8MBP/aP/4OOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBv/6z3yGHGXHUMcadcJIpp51h1jnnWXDRJZZdcZU1191g0y232XHXPfY98JAjjz3h1DPPufDSK6698ZY7733g0SefefHVN9798JMvv/1hIPgDP/sdcpgRRx1j3AknmXLaGWadc54FF11i2RVXWXPdDTbdcpsdd91j3wMPOfLYE04985wLL73i2htvufPeBx598pkXX33j3Q8/+fLbHwaCf+MffYccZsRRxxh3wkmmnHaGWeecZ8FFl1h2xVXWXHeDTbfcZsdd99j3wEOOPPaEU88858JLr7j2xlvuvPeBR5985sVX33j3w0++/PaHgeAP/sx3yGFGHHWMcSecZMppZ5h1znkWXHSJZVdcZc11N9h0y2123HWPfQ885MhjTzj1zHMuvPSKa2+85c57H3j0yWdefPWNdz/85MtvfxgI/s2f+Q45zIijjjHuhJNMOe0Ms845z4KLLrHsiqusue4Gm265zY677rHvgYcceewJp555zoWXXnHtjbfcee8Djz75zIuvvvHuh598+e0PA8Ef+offIYcZcdQxxp1wkimnnWHWOedZcNElll1xlTXX3WDTLbfZcdc99j3wkCOPPeHUM8+58NIrrr3xljvvfeDRJ5958dU33v3wky+//WEg+Ld++jvkMCOOOsa4E04y5bQzzDrnPAsuusSyK66y5robbLrlNjvuuse+Bx5y5LEnnHrmORdeesW1N95y570PPPrkMy+++sa7H37y5bc/DAR/+Ke/Qw4z4qhjjDvhJFNOO8Osc86z4KJLLLviKmuuu8GmW26z46577HvgIUcee8KpZ55z4aVXXHvjLXfe+8CjTz7z4qtvvPvhJ19++8NA8G//g++Qw4w46hjjTjjJlNPOMOuc8yy46BLLrrjKmutusOmW2+y46x77HnjIkceecOqZ51x46RXX3njLnfc+8OiTz7z46hvvfvjJl9/+MBD8kZ/6DjnMiKOOMe6Ek0w57QyzzjnPgosuseyKq6y57gabbrnNjrvuse+Bhxx57AmnnnnOhZdece2Nt9x57wOPPvnMi6++8e6Hn3z57Q8Dwb/zU98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4o3//O+QwI446xrgTTjLltDPMOuc8Cy66xLIrrrLmuhtsuuU2O+66x74HHnLksSeceuY5F156xbU33nLnvQ88+uQzL776xrsffvLltz8MBP/uT36HHGbEUccYd8JJppx2hlnnnGfBRZdYdsVV1lx3g0233GbHXffY98BDjjz2hFPPPOfCS6+49sZb7rz3gUeffObFV99498NPvvz2h4Hgj/3kd8hhRhx1jHEnnGTKaWeYdc55Flx0iWVXXGXNdTfYdMttdtx1j30PPOTIY0849cxzLrz0imtvvOXOex949MlnXnz1jXc//OTLb38YCP69n/gOOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBH//x75DDjDjqGONOOMmU084w65zzLLjoEsuuuMqa626w6Zbb7LjrHvseeMiRx55w6pnnXHjpFdfeeMud9z7w6JPPvPjqG+9++MmX3/4wEPyJH/8OOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBn/x73yGHGXHUMcadcJIpp51h1jnnWXDRJZZdcZU1191g0y232XHXPfY98JAjjz3h1DPPufDSK6698ZY7733g0SefefHVN9798JMvv/1hIPj3f+w75DAjjjrGuBNOMuW0M8w65zwLLrrEsiuusua6G2y65TY77rrHvgcecuSxJ5x65jkXXnrFtTfecue9Dzz65DMvvvrGux9+8uW3PwwEf+rHvkMOM+KoY4w74SRTTjvDrHPOs+CiSyy74iprrrvBpltus+Oue+x74CFHHnvCqWeec+GlV1x74y133vvAo08+8+Krb7z74SdffvvDQPAf/N3vkMOMOOoY4044yZTTzjDrnPMsuOgSy664yprrbrDpltvsuOse+x54yJHHnnDqmedceOkV1954y533PvDok8+8+Oob7374yZff/jAQ/Okf/Q45zIijjjHuhJNMOe0Ms845z4KLLrHsiqusue4Gm265zY677rHvgYcceewJp555zoWXXnHtjbfcee8Djz75zIuvvvHuh598+e0PA8F/+KPfIYcZcdQxxp1wkimnnWHWOedZcNElll1xlTXX3WDTLbfZcdc99j3wkCOPPeHUM8+58NIrrr3xljvvfeDRJ5958dU33v3wky+//WEg+DN/5zvkMCOOOsa4E04y5bQzzDrnPAsuusSyK66y5robbLrlNjvuuse+Bx5y5LEnnHrmORdeesW1N95y570PPPrkMy+++sa7H37y5bc/DAT/0Y98hxxmxFHHGHfCSaacdoZZ55xnwUWXWHbFVdZcd4NNt9xmx1332PfAQ4489oRTzzznwkuvuPbGW+6894FHn3zmxVffePfDT7789oeB4M/+yHfIYUYcdYxxJ5xkymlnmHXOeRZcdIllV1xlzXU32HTLbXbcdY99DzzkyGNPOPXMcy689Iprb7zlznsfePTJZ1589Y13P/zky29/GAj+47/9HXKYEUcdY9wJJ5ly2hlmnXOeBRddYtkVV1lz3Q023XKbHXfdY98DDzny2BNOPfOcCy+94tobb7nz3gceffKZF199490PP/ny2x8Ggj/3w98hhxlx1DHGnXCSKaedYdY551lw0SWWXXGVNdfdYNMtt9lx1z32PfCQI4894dQzz7nw0iuuvfGWO+994NEnn3nx1Tfe/fCTL7/9YSD4T374O+QwI446xrgTTjLltDPMOuc8Cy66xLIrrrLmuhtsuuU2O+66x74HHnLksSeceuY5F156xbU33nLnvQ88+uQzL776xrsffvLltz8MBH/+b32HHGbEUccYd8JJppx2hlnnnGfBRZdYdsVV1lx3g0233GbHXffY98BDjjz2hFPPPOfCS6+49sZb7rz3gUeffObFV99498NPvvz2h4HgP/2h75DDjDjqGONOOMmU084w65zzLLjoEsuuuMqa626w6Zbb7LjrHvseeMiRx55w6pnnXHjpFdfeeMud9z7w6JPPvPjqG+9++MmX3/4wEPyFH/oOOcyIo44x7oSTTDntDLPOOc+Ciy6x7IqrrLnuBptuuc2Ou+6x74GHHHnsCaeeec6Fl15x7Y233HnvA48++cyLr77x7oeffPntDwPBf/Y3v0MOM+KoY4w74SRTTjvDrHPOs+CiSyy74iprrrvBpltus+Oue+x74CFHHnvCqWeec+GlV1x74y133vvAo08+8+Krb7z74SdffvvDQPAXf/A75DAjjjrGuBNOMuW0M8w65zwLLrrEsiuusua6G2y65TY77rrHvgcecuSxJ5x65jkXXnrFtTfecue9Dzz65DMvvvrGux9+8uW3PwwE//kPfoccZsRRxxh3wkmmnHaGWeecZ8FFl1h2xVXWXHeDTbfcZsdd99j3wEOOPPaEU88858JLr7j2xlvuvPeBR5985sVX33j3w0++/PaHgeAv/Y3vkMOMOOoY4044yZTTzjDrnPMsuOgSy664yprrbrDpltvsuOse+x54yJHHnnDqmedceOkV1954y533PvDok8+8+Oob7374yZff/jAQ/Bc/8B1ymBFHHWPcCSeZctoZZp1zngUXXWLZFVdZc90NNt1ymx133WPfAw858tgTTj3znAsvveLaG2+5894HHn3ymRdffePdDz/58tsfBoK//APfIYcZcdQxxp1wkimnnWHWOedZcNElll1xlTXX3WDTLbfZcdc99j3wkCOPPeHUM8+58NIrrr3xljvvfeDRJ5958dU33v3wky+//WEg+C//+nfIYUYcdYxxJ5xkymlnmHXOeRZcdIllV1xlzXU32HTLbXbcdY99DzzkyGNPOPXMcy689Iprb7zlznsfePTJZ1589Y13P/zky29/+L8Bak4bTg+KTSoAAAAASUVORK5CYII=" alt="Sample gradient" width="160" height="90">
<div data-quill-embed="datagrid" data-grid-id="demo_grid" data-grid-payload='{"gridId":"demo_grid","columns":[{"id":"feature","header":"Feature","width":140},{"id":"shortcut","header":"Shortcut","width":120},{"id":"status","header":"Status","width":100}],"rows":[{"id":"r1","cells":{"feature":"Bold","shortcut":"Mod+B","status":"Ready"}},{"id":"r2","cells":{"feature":"Lists","shortcut":"Mod+Shift+8","status":"Ready"}}]}'></div>
`;

const editor = createQuillEditor({
  plugins: [
    paragraph(),
    heading(),
    basicStyles(),
    font(),
    blockQuote(),
    codeBlock(),
    horizontalLine(),
    alignment(),
    indent({ types: ["paragraph", "heading"] }),
    list(),
    link(),
    image({ allowDataImage: true, resizable: true }),
    datagrid(),
    history(),
    placeholder({ placeholder: "Start writing…" }),
  ],
  content: INITIAL_CONTENT,
  popupMode: false,
});

const app = document.querySelector<HTMLElement>("#app");
const toolbar = document.querySelector<HTMLElement>("#toolbar");
const content = document.querySelector<HTMLElement>("#content");
const popover = document.querySelector<HTMLElement>("#link-popover");
const linkUrl = document.querySelector<HTMLInputElement>("#link-url");
const linkApply = document.querySelector<HTMLButtonElement>("#link-apply");
const linkClear = document.querySelector<HTMLButtonElement>("#link-clear");
const readOnly = document.querySelector<HTMLInputElement>("#readonly");
if (
  app === null ||
  toolbar === null ||
  content === null ||
  popover === null ||
  linkUrl === null ||
  linkApply === null ||
  linkClear === null ||
  readOnly === null
) {
  throw new Error("The vanilla example markup is incomplete");
}

// The narrowing above is not visible inside the callbacks below, so bind the
// two elements the closures keep using to non-nullable aliases.
const toolbarElement: HTMLElement = toolbar;
const contentElement: HTMLElement = content;

attachQuillRoot(app, editor);
attachQuillContent(content, editor, { placeholder: "Start writing…" });

const bubble = document.querySelector<HTMLElement>("#bubble");
if (bubble !== null) {
  for (const [command, label, icon] of [
    ["bold.toggle", "Bold", "bold"],
    ["italic.toggle", "Italic", "italic"],
    ["underline.toggle", "Underline", "underline"],
    ["strike.toggle", "Strike", "strike"],
    ["code.toggle", "Code", "code"],
  ] as const) {
    const button = document.createElement("button");
    button.type = "button";
    button.title = label;
    bubble.append(button);
    attachQuillToolbarButton(button, editor, { command, label, icon });
  }
  attachQuillBubble(bubble, editor);
}

function addGroup(label: string): HTMLDivElement {
  const group = document.createElement("div");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);
  toolbarElement.append(group);
  return group;
}

function addButton(
  group: HTMLElement,
  options: AttachQuillToolbarButtonOptions,
): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  if (options.icon === undefined) {
    element.textContent = options.label ?? options.command;
  }
  element.title = options.label ?? options.command;
  group.append(element);
  attachQuillToolbarButton(element, editor, options);
  return element;
}

function addColorInput(
  group: HTMLElement,
  label: string,
  command: string,
  value: string,
): void {
  const input = document.createElement("input");
  input.type = "color";
  input.value = value;
  input.setAttribute("aria-label", label);
  input.title = label;
  input.addEventListener("change", () => {
    editor.commands.run(command, { value: input.value });
  });
  group.append(input);
}

const marks = addGroup("Inline styles");
for (const [command, label, icon] of [
  ["bold.toggle", "Bold", "bold"],
  ["italic.toggle", "Italic", "italic"],
  ["underline.toggle", "Underline", "underline"],
  ["strike.toggle", "Strike", "strike"],
  ["code.toggle", "Code", "code"],
] as const) {
  addButton(marks, { command, label, icon });
}

const colors = addGroup("Colour and highlight");
addColorInput(colors, "Text colour", "font.setColor", "#ff0000");
addColorInput(colors, "Highlight", "font.setBackground", "#ffff00");
addButton(colors, { command: "font.unsetColor", label: "No colour" });
addButton(colors, { command: "font.unsetBackground", label: "No highlight" });

const blocks = addGroup("Blocks");
addButton(blocks, {
  command: "paragraph.set",
  label: "Paragraph",
  icon: "paragraph",
});
addButton(blocks, {
  command: "heading.toggle",
  args: { level: 1 },
  label: "Heading 1",
  icon: "heading-1",
});
addButton(blocks, {
  command: "heading.toggle",
  args: { level: 2 },
  label: "Heading 2",
  icon: "heading-2",
});
addButton(blocks, {
  command: "heading.toggle",
  args: { level: 3 },
  label: "Heading 3",
  icon: "heading-3",
});
addButton(blocks, {
  command: "blockquote.toggle",
  label: "Quote",
  icon: "blockquote",
});
addButton(blocks, {
  command: "codeBlock.toggle",
  label: "Code block",
  icon: "code-block",
});
addButton(blocks, {
  command: "horizontalRule.insert",
  label: "Divider",
  icon: "horizontal-rule",
});
addButton(blocks, {
  command: "list.toggleBullet",
  label: "Bullet list",
  icon: "bullet-list",
});
addButton(blocks, {
  command: "list.toggleOrdered",
  label: "Numbered list",
  icon: "ordered-list",
});

const layout = addGroup("Alignment and indentation");
for (const [align, label] of [
  ["left", "Align left"],
  ["center", "Align centre"],
  ["right", "Align right"],
] as const) {
  addButton(layout, {
    command: "alignment.set",
    args: { align },
    label,
    icon: `align-${align}`,
  });
}
addButton(layout, {
  command: "indent.increase",
  label: "Indent",
  icon: "indent",
});
addButton(layout, {
  command: "indent.decrease",
  label: "Outdent",
  icon: "outdent",
});

const inserts = addGroup("Insert");
const linkButton = document.createElement("button");
linkButton.type = "button";
linkButton.textContent = "Link";
linkButton.title = "Insert link";
linkButton.setAttribute("aria-label", "Insert link");
linkButton.setAttribute("data-quill-toolbar-item", "");
inserts.append(linkButton);
const linkPopover = attachQuillPopover(popover, editor, {
  trigger: linkButton,
  label: "Insert link",
  onOpenChange(open) {
    if (!open) {
      return;
    }
    const value = editor.commands.getState("link.toggle").value;
    linkUrl.value = typeof value === "string" ? value : "";
    linkUrl.focus();
  },
});

const imageUrl = document.createElement("input");
imageUrl.type = "url";
imageUrl.placeholder = "Image URL";
imageUrl.setAttribute("aria-label", "Image URL");
inserts.append(imageUrl);
const imageButton = document.createElement("button");
imageButton.type = "button";
imageButton.textContent = "Image";
imageButton.title = "Insert image";
imageButton.setAttribute("aria-label", "Insert image");
inserts.append(imageButton);
imageButton.addEventListener("click", () => {
  const src = imageUrl.value.trim();
  if (src === "") {
    return;
  }
  editor.commands.run("image.insert", { src, alt: "Image" });
  imageUrl.value = "";
});

const tables = addGroup("Data grid");
addButton(tables, {
  command: "datagrid.insert",
  label: "Insert data grid",
  icon: "datagrid",
});

const historyGroup = addGroup("History");
addButton(historyGroup, {
  command: "history.undo",
  label: "Undo",
  icon: "undo",
});
addButton(historyGroup, {
  command: "history.redo",
  label: "Redo",
  icon: "redo",
});

attachQuillToolbar(toolbarElement, editor, { label: "Formatting" });

function closeLinkPopover(): void {
  linkPopover.close();
  contentElement.focus();
}

linkApply.addEventListener("click", () => {
  const href = linkUrl.value.trim();
  if (href === "") {
    return;
  }
  editor.commands.run("link.set", { href, target: "_blank" });
  closeLinkPopover();
});
linkClear.addEventListener("click", () => {
  editor.commands.run("link.unset");
  closeLinkPopover();
});
linkUrl.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    linkApply.click();
  }
});

readOnly.addEventListener("change", () => {
  editor.setReadOnly(readOnly.checked);
});

contentElement.focus();
