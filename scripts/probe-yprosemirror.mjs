import * as yprosemirror from 'y-prosemirror';
console.log('y-prosemirror named exports:', Object.keys(yprosemirror));
import * as yjs from 'yjs';
console.log('yjs has YMap:', typeof yjs.YMap, 'Y.Doc:', typeof yjs.Doc);