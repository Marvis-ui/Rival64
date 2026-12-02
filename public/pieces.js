'use strict';
// Silhouettes share a viewBox so each set occupies the same square.
const carvedShapes={
 p:'M19 11a5 5 0 1 1 10 0c0 3-2 5-4 6 1 6 3 10 7 15l2 3H14l2-3c4-5 6-9 7-15-2-1-4-3-4-6Z',
 n:'M11 33c3-7 11-11 13-16l-8 5-6-2 2-6 7-7 1-4 5 4 5-3 1 6c7 5 7 15 5 23l1 3H11Z',
 b:'M24 3c1 5 10 9 10 16 0 4-2 7-6 9l4 6H16l4-6c-4-2-6-5-6-9 0-7 8-11 10-16Z',
 r:'M11 6h6v5h4V6h6v5h4V6h6v11l-5 4 1 11 3 4H12l3-4 1-11-5-4Z',
 q:'M7 10l10 10 1-14 6 12 6-12 1 14 10-10-7 22H14Z',
 k:'M21 3h6v4h5v5h-5v4c6-3 13-1 12 5l-7 12H16L9 21c-1-6 6-8 12-5v-4h-5V7h5Z'
};
const facetedShapes={
 p:'M24 5l8 7-4 8h-8l-4-8zM21 21h6l4 10 5 5H12l5-5z',
 n:'M9 33l12-15-9 5-5-5 12-9 4-6 2 6 6-4 5 12-3 15 4 4H10z',
 b:'M24 3l11 15-7 9 6 9H14l6-9-7-9z',
 r:'M10 6h7v6h4V6h6v6h4V6h7v12l-7 5 2 9 4 4H11l4-4 2-9-7-5z',
 q:'M6 9l10 9 2-13 6 11 6-11 2 13 10-9-8 22H14zM15 32h18l3 4H12z',
 k:'M21 3h6v5h6v5h-6v4l7-3 6 7-9 12H17L8 21l6-7 7 3v-4h-6V8h6z'
};
const innerDetail={p:'M19 28h10',n:'M18 14l3-2M27 14c4 7 2 11-1 16',b:'M26 12l-5 8',r:'M16 19h16',q:'M15 28h18',k:'M16 28h16'};
function pieceArt(type,color){
 const node=document.createElement('span');node.className='pieceArt '+(color==='w'?'lightMan':'darkMan');node.setAttribute('aria-hidden','true');
 const silhouette='<path d="'+carvedShapes[type]+'"/><path d="M14 34h20l3 5H11zM10 39h28v4H10z"/><path class="engraving" d="'+innerDetail[type]+'"/>';
 const facets='<g class="faceted"><path d="'+facetedShapes[type]+'"/><path d="M14 35h20l5 7H9z"/><path class="engraving" d="'+innerDetail[type]+'"/></g>';
 const letters='<path d="M11 5h26l5 7v24l-5 7H11l-5-7V12z"/><text x="24" y="33" text-anchor="middle">'+type.toUpperCase()+'</text>';
 node.innerHTML='<svg viewBox="0 0 48 48" focusable="false"><g class="carving">'+silhouette+'</g>'+facets+'<g class="notation">'+letters+'</g></svg>';
 node.dataset.man=color+type.toUpperCase();
 return node;
}
function glide(move,board=document.getElementById('board')){
 if(!move||document.documentElement.classList.contains('staticPieces')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const from=board.querySelector('[data-square="'+move.from+'"]'),to=board.querySelector('[data-square="'+move.to+'"]');
 const art=to?.querySelector('.pieceArt');if(!from||!art)return;
 const start=from.getBoundingClientRect(),end=to.getBoundingClientRect();
 const ghost=art.cloneNode(true);ghost.classList.add('gliding');ghost.style.cssText='left:'+to.offsetLeft+'px;top:'+to.offsetTop+'px;width:'+end.width+'px;height:'+end.height+'px';board.append(ghost);
 art.style.visibility='hidden';
 const motion=ghost.animate([{transform:'translate('+(start.left-end.left)+'px,'+(start.top-end.top)+'px)'},{transform:'translate(0,0)'}],{duration:Number(document.documentElement.dataset.speed)||165,easing:'cubic-bezier(.2,.7,.25,1)'});
 motion.onfinish=motion.oncancel=()=>{art.style.visibility='';ghost.remove();};
}
