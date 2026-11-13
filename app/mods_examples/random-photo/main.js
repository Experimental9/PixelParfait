// Random photo, an example script mod for PixelParfait by 009Yann.
// A script mod talks to PixelParfait through PP (see MODDING.txt). Every PP call returns a promise.
// This one needs two permissions, listed in mod.json: "ui" (to add the button) and "photos" (to see and
// open the photos in view).

PP.addButton({ id: 'random', label: 'Random', icon: 'dice', place: 'top', tip: 'Open a random photo (Alt+R)' });
PP.addShortcut({ key: 'r', id: 'random' });   // Alt+R does the same as the button

let last = null;   // so the same photo does not come up twice in a row

async function openRandom() {
  const photos = await PP.items({ kind: 'image' });   // the photos in view right now
  if (!photos.length) return PP.toast('There are no photos here.');
  let pick;
  do { pick = photos[Math.floor(Math.random() * photos.length)]; } while (photos.length > 1 && pick.id === last);
  last = pick.id;
  await PP.open(pick.id);
}

PP.on('button', id => { if (id === 'random') return openRandom(); });
PP.on('shortcut', id => { if (id === 'random') return openRandom(); });
