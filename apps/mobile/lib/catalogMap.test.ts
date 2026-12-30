import { describe, expect, it } from 'vitest';

import { clusterAtZoom, getCatalogMapBounds, parseCatalogMapMessage, projectToPixels, toScriptJson } from './catalogMap';
import { buildCatalogMapHtml, findCreditUrl } from './catalogMapHtml';

const town = (name: string, lat: number, lng: number, count = 1) => ({
  key: `${lat},${lng}`, town: name, lat, lng, events: Array.from({ length: count }, (_, index) => ({ id: `${name}-${index}` })),
});
const places = [town('Annecy', 45.9, 6.13, 3), town('La Clusaz', 45.9, 6.42), town('Nice', 43.7, 7.27)];

describe('clusterAtZoom', () => {
  it('projects like Leaflet', () => {
    expect(projectToPixels({ lat: 0, lng: 0 }, 0)).toEqual({ x: 128, y: 128 });
    expect(projectToPixels({ lat: 0, lng: 180 }, 1).x).toBe(512);
    expect(projectToPixels({ lat: 85.0511, lng: 0 }, 0).y).toBeCloseTo(0, 2);
  });

  it('groups neighbours from afar and separates them up close', () => {
    expect(clusterAtZoom(places, 6).map((cluster) => cluster.eventCount)).toEqual([4, 1]);
    expect(clusterAtZoom(places, 9)).toHaveLength(3);
  });
});

describe('getCatalogMapBounds', () => {
  it('frames the whole circle around a place', () => {
    const [[south, west], [north, east]] = getCatalogMapBounds(places, { label: 'Annecy', lat: 45.9, lng: 6.13, radiusKm: 50 });
    expect(north - south).toBeCloseTo(0.9, 1);
    expect(east - west).toBeCloseTo(1.29, 1);
  });

  it('frames the results without a place', () => {
    const [[south], [north]] = getCatalogMapBounds(places, null);
    expect(south).toBeCloseTo(43.6);
    expect(north).toBeCloseTo(46);
  });
});

describe('messages with the map page', () => {
  it('accepts the known messages only', () => {
    expect(parseCatalogMapMessage('{"type":"ready","zoom":6.5}')).toEqual({ type: 'ready', zoom: 6.5 });
    expect(parseCatalogMapMessage('{"type":"marker","key":"a","extra":1}')).toEqual({ type: 'marker', key: 'a' });
    expect(parseCatalogMapMessage('{"type":"tiles","ok":false}')).toEqual({ type: 'tiles', ok: false });
    for (const raw of ['', 'null', '{"type":"zoom"}', '{"type":"zoom","zoom":99}', '{"type":"marker"}', '{"type":"open","url":"x"}']) {
      expect(parseCatalogMapMessage(raw)).toBeNull();
    }
  });

  it('cannot close the script it is written in', () => {
    expect(toScriptJson('</script>\u2028')).toBe('"\\u003c/script>\\u2028"');
    expect(buildCatalogMapHtml({ zoomIn: '</script><img>', zoomOut: '-' })).not.toContain('</script><img>');
  });

  it('opens the credits and nothing else', () => {
    expect(findCreditUrl('https://www.openstreetmap.org/copyright')).toBeTruthy();
    expect(findCreditUrl('https://example.com/')).toBeNull();
  });
});
