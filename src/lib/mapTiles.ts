import L from 'leaflet';

/**
 * Closes the hairline gaps between map tiles. Tiles sit edge to edge, so while the map is at an in-between zoom
 * (pinching, zoom animation) their edges round to different screen pixels and the background shows through as
 * thin lines, mostly on iPhones and iPads. Each tile is drawn 1px larger, so it tucks under the next one.
 * styles.css turns off Leaflet's "plus-lighter" tile blending, which would brighten the overlap instead.
 */
const proto = L.GridLayer.prototype as unknown as { _initTile(this: L.GridLayer, tile: HTMLElement): void };
const initTile = proto._initTile;

L.GridLayer.include({
  _initTile(this: L.GridLayer, tile: HTMLElement) {
    initTile.call(this, tile);
    const size = this.getTileSize();
    tile.style.width = `${size.x + 1}px`;
    tile.style.height = `${size.y + 1}px`;
  },
});

/**
 * Loads failed tiles again. Leaflet asks for each tile once, so a dropped connection leaves blank squares until the
 * map is moved or the page reloaded. A failed tile is asked for again after each of RETRY_DELAYS, then left alone
 * (it may not exist). When the connection comes back, or the app or tab is returned to, every tile that is still
 * missing gets a fresh start, including ones whose request never finished.
 */
const RETRY_DELAYS = [2000, 6000, 20000];

type Tiles = { _tiles?: Record<string, { el: HTMLElement }> };
const missingTiles = (layer: L.TileLayer) =>
  Object.values((layer as unknown as Tiles)._tiles ?? {})
    .map((t) => t.el as HTMLImageElement)
    .filter((el) => !el.classList.contains('leaflet-tile-loaded'));

L.TileLayer.addInitHook(function (this: L.TileLayer) {
  let tries = new WeakMap<HTMLImageElement, number>();
  const timers = new Map<HTMLImageElement, number>();
  const stopTimers = () => {
    timers.forEach((t) => window.clearTimeout(t));
    timers.clear();
  };
  // Take the address off for a moment first, to cancel a request that is stuck. Put back at once (no delay), the
  // browser just goes on waiting for the stuck one.
  const reload = (tile: HTMLImageElement) => {
    const url = tile.src;
    if (!url) return; // already being asked for again
    tile.removeAttribute('src');
    window.setTimeout(() => {
      // skip tiles the map has dropped since (moved or zoomed away)
      if (missingTiles(this).includes(tile)) tile.src = url;
    }, 250);
  };

  this.on('tileerror', (e: L.TileErrorEvent) => {
    const tile = e.tile as HTMLImageElement;
    const n = tries.get(tile) ?? 0;
    if (n >= RETRY_DELAYS.length) return;
    tries.set(tile, n + 1);
    window.clearTimeout(timers.get(tile));
    timers.set(
      tile,
      window.setTimeout(() => {
        timers.delete(tile);
        reload(tile);
      }, RETRY_DELAYS[n]),
    );
  });

  const wake = () => {
    if (document.visibilityState === 'hidden') return;
    stopTimers();
    tries = new WeakMap();
    missingTiles(this).forEach(reload);
  };
  const listen = () => {
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
  };
  const unlisten = () => {
    window.removeEventListener('online', wake);
    document.removeEventListener('visibilitychange', wake);
    stopTimers();
  };
  this.on('add', listen);
  this.on('remove', unlisten);
});
