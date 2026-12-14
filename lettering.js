// A compact set of custom block letters. Each glyph is drawn on a 60 x 100 grid.
const shapes = {
 Y:'M0 0H29L33 33L41 0H64L46 62V100H16V60Q5 41 0 0',
 U:'M0 0H28V68Q28 75 32 75Q36 75 36 68V0H63L62 64Q61 100 31 100Q0 100 0 67Z',
 Z:'M0 0H54L53 21L28 76L54 75V100H-1V80L26 24L0 25Z',
 P:'M0 100V0H28Q58 0 58 30Q58 68 24 69V100ZM24 21V49Q35 49 35 31Q35 21 24 21Z',
 O:'M31 0Q61 0 61 44Q61 100 30 100Q0 100 0 54Q0 0 31 0ZM32 22Q24 22 24 59Q24 78 29 78Q37 78 37 41Q37 22 32 22Z',
 '!':'M-1 0H31L24 66H4ZM13 73C32 72 30 100 12 100C-5 101 -4 74 13 73',
 E:'M0 0H52V24H27V37H48V60H27V76H53V100H0Z',
 A:'M15 0H53L68 100H40L39 83H24L22 100H-4ZM31 21L26 62H37L34 21Z',
 C:'M61 38L36 40Q39 22 32 22Q24 22 24 55Q24 79 30 79Q37 79 37 58L61 57Q61 100 30 100Q0 100 0 51Q0 0 32 0Q61 0 61 38',
 H:'M0 0H26V35H37V0H63V100H37V60H26V100H0Z',
 L:'M0 0H29V74H52V100H0Z',I:'M0 0H28V100H0Z',
 M:'M0 0H32L40 36L50 0H81V100H56V47L45 91H33L23 47V100H0Z'
}
const spacing={Y:70,U:69,Z:60,P:64,O:67,'!':34,E:64,A:72,C:66,H:68,L:60,I:35,M:88}
function word(str,x,y,width,height,slant){
  let dx=0
  const paths=Array.from(str,c=>{
    const shape='<path transform="translate('+dx+' 0)" d="'+shapes[c]+'"/>'
    dx+=spacing[c]
    return shape
  }).join('')
  return '<g stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill-rule="evenodd" transform="translate('+x+' '+y+') skewY('+slant+') skewX(-10) scale('+width/(dx-5)+' '+height/100+')">'+paths+'</g>'
}
export function title(name,compact){
  const svg=document.querySelector('#type')
  svg.setAttribute('viewBox',compact?'0 0 1130 305':'0 0 575 540')
  const rays='<use href="#rays" transform="translate('+(compact?'1040 130':'501 355')+') rotate(-6) scale(1.04 1.28)"/>'
  svg.innerHTML=(compact
    ?word(name,50,47,510,242,-4.5)+word('POP!',601,47,468,242,-4.5)
    :word(name,38,72,520,227,-7.4)+word('POP!',47,314,473,223,-7.4))+rays
}
