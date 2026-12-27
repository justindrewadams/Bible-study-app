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
