/* Isolated pixel-sun scroll study, based on scroll.md */
const indicator = document.getElementById("scroll-indicator");
const track = document.getElementById("sun-track");
const progressElement = document.getElementById("scroll-progress");
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let dots = [], start = 0, length = 0, scale = 1, targetY = 0, currentY = 0, animationId = null, lastTime = 0;
function getProgress() {
  const root = document.scrollingElement || document.documentElement;
  const available = root.scrollHeight - root.clientHeight;
  return available > 0 ? Math.max(0, Math.min(1, root.scrollTop / available)) : 0;
}
function getIllumination(distance) {
  const inner = 108 * scale, outer = 216 * scale;
  if (distance <= inner) return 1;
  if (distance >= outer) return 0;
  const t = (distance - inner) / (outer - inner);
  return 1 - t * t * (3 - 2 * t);
}
function render() {
  indicator.style.setProperty("--sun-y", `${currentY}px`);
  dots.forEach(function (dot) {
    const amount = getIllumination(Math.abs(dot.y - currentY));
    const r = Math.round(75 + 180 * amount), g = Math.round(82 + 169 * amount), b = Math.round(96 + 138 * amount);
    dot.element.style.backgroundColor = `rgb(${r},${g},${b})`;
  });
}
function animate(time) {
  const dt = lastTime ? Math.min(50, time-lastTime) : 16.667;
  lastTime = time;
  const alpha = 1 - Math.pow(.88, dt / 16.667);
  currentY += (targetY - currentY) * alpha;
  if (Math.abs(currentY - targetY) < .1) {currentY=targetY;render();animationId=null;lastTime=0;return;}
  render();animationId=requestAnimationFrame(animate);
}
function onScroll() {
  const progress = getProgress();
  targetY = start + progress * length;
  progressElement.setAttribute("aria-valuenow",String(Math.round(progress*100)));
  if(motionQuery.matches) {if(animationId)cancelAnimationFrame(animationId);animationId=null;currentY=targetY;render();return;}
  if(animationId===null)animationId=requestAnimationFrame(animate);
}
function rebuild() {
  if(animationId)cancelAnimationFrame(animationId);
  animationId=null;lastTime=0;
  scale=Math.min(1,Math.max(.34,Math.min(window.innerWidth/1652,window.innerHeight/2211)));
  indicator.style.setProperty("--scale",scale);
  start=window.innerHeight*.087;length=window.innerHeight*.826;
  const count=Math.max(2,Math.round(length/(24*scale))+1);
  track.replaceChildren();dots=[];
  for(let i=0;i<count;i++) {
    const element=document.createElement("span");element.className="sun-dot";
    const y=start+length*i/(count-1);element.style.top=`${y}px`;
    track.appendChild(element);dots.push({element,y});
  }
  targetY=start+getProgress()*length;currentY=targetY;render();onScroll();
}
window.addEventListener("scroll",onScroll,{passive:true});window.addEventListener("resize",rebuild);window.addEventListener("pageshow",rebuild);motionQuery.addEventListener("change",onScroll);rebuild();
