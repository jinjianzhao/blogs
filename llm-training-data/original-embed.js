const embeddedDemos = new Map();
function loadOriginalDemo(demo) {
  const frame = demo.querySelector('iframe');
  if (frame.hasAttribute('src')) return;
  embeddedDemos.set(frame.contentWindow, frame);
  frame.src = frame.dataset.src;
}
const nearbyDemos = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    loadOriginalDemo(entry.target);
    nearbyDemos.unobserve(entry.target);
  }
}, { rootMargin: '240px 0px' });
for (const demo of document.querySelectorAll('#frontier-sft .frontier-original-demo')) {
  nearbyDemos.observe(demo);
}
window.addEventListener('message', event => {
  if (event.origin !== 'null' || event.data?.type !== 'frontier-figure-height') return;
  const frame = embeddedDemos.get(event.source);
  const height = event.data.height;
  if (frame && Number.isInteger(height) && height >= 80 && height < 6000) frame.height = height;
});
function revealOriginalDemo() {
  const match = location.hash.match(/^#(frontier-demo-(coverage|quality|tradeoff|svg|merge))$/);
  const demo = match && document.getElementById(match[1]);
  if (demo) loadOriginalDemo(demo);
}
window.addEventListener('hashchange', revealOriginalDemo);
revealOriginalDemo();
