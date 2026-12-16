// Reversible display adjustments shared with the private picker. No pixel changes on disk.
(() => {
  const node=document.createElementNS('http://www.w3.org/2000/svg','svg');
  node.setAttribute('width','0'); node.setAttribute('height','0');
  node.setAttribute('aria-hidden','true'); node.style.position='absolute';
  // A red-green difference key fades to zero on the cool water. Blend a restrained
  // reduction in green and blue only into the naturally warm parts of the plumage.
  node.innerHTML='<defs><filter id="plumage" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">'+
    '<feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  7 -7 0 0 -.045" result="key"/>'+
    '<feColorMatrix in="SourceGraphic" values="1.02 0 0 0 0  0 .884 0 0 0  0 0 .946 0 0  0 0 0 1 0" result="warm"/>'+
    '<feComposite in="warm" in2="key" operator="in" result="feathers"/>'+
    '<feComposite in="feathers" in2="SourceGraphic" operator="over"/></filter></defs>';
  document.body.prepend(node);
  window.grade={rose:'url(#plumage)', clear:'contrast(1.058) saturate(1.055)',lift:'brightness(1.055) contrast(.99)',quiet:'saturate(.94)'};
})();
