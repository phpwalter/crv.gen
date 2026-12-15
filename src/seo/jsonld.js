// schema.org JSON-LD shared by page builders.
import { absolute } from '../render/context.js';

export function breadcrumbLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem', position: i + 1, name: it.label, ...(it.href ? { item: absolute(it.href) } : {}),
    })),
  };
}

export function collectionLd({ name, description, url, items }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name, description, url,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: absolute(it.url), name: it.name })),
    },
  };
}
