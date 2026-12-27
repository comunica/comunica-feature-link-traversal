import { QueryEngine } from '../lib';

if (!globalThis.window) {
  jest.useRealTimers();
}

const EX = 'http://example.org/';

// Paged reply collections, shaped like ActivityStreams `replies`, each in its own document
const documents: Record<string, string> = {
  [`${EX}root`]: `<${EX}root> <${EX}replies> <${EX}root-replies> .`,
  [`${EX}root-replies`]: `<${EX}root-replies> <${EX}first> <${EX}root-page1> .`,
  [`${EX}root-page1`]: `<${EX}root-page1> <${EX}items> <${EX}a> ; <${EX}next> <${EX}root-page2> .`,
  [`${EX}root-page2`]: `<${EX}root-page2> <${EX}items> <${EX}b> .`,
  [`${EX}a`]: `<${EX}a> <${EX}replies> <${EX}a-replies> .`,
  [`${EX}a-replies`]: `<${EX}a-replies> <${EX}first> <${EX}a-page1> .`,
  [`${EX}a-page1`]: `<${EX}a-page1> <${EX}items> <${EX}c> .`,
  [`${EX}b`]: `<${EX}b> <${EX}content> "b" .`,
  [`${EX}c`]: `<${EX}c> <${EX}content> "c" .`,
};

async function fetchDocument(input: RequestInfo | URL): Promise<Response> {
  const url = typeof input === 'string' ? input : 'url' in input ? input.url : input.href;
  const body = documents[url];
  return body === undefined ?
    new Response('Not found', { status: 404 }) :
    new Response(body, { status: 200, headers: { 'content-type': 'text/turtle' }});
}

describe('System test: QuerySparqlLinkTraversal property paths', () => {
  const engine = new QueryEngine();

  it('evaluates a zero-or-more path nested in a one-or-more path', async() => {
    const bindings = await engine.queryBindings(`
SELECT ?reply WHERE {
  <${EX}root> (<${EX}replies>/<${EX}first>/<${EX}next>*/<${EX}items>)+ ?reply
}`, { sources: [ `${EX}root` ], fetch: fetchDocument, lenient: true });
    const replies = (await bindings.toArray()).map(b => b.get('reply')!.value).sort();
    expect(replies).toEqual([ `${EX}a`, `${EX}b`, `${EX}c` ]);
  });

  it('evaluates a zero-or-more path with variables on both sides', async() => {
    const bindings = await engine.queryBindings(`
SELECT ?page ?next WHERE {
  ?page <${EX}next>* ?next
}`, { sources: [ `${EX}root-page1` ], fetch: fetchDocument, lenient: true });
    const pairs = (await bindings.toArray()).map(b => `${b.get('page')!.value} ${b.get('next')!.value}`).sort();
    expect(pairs).toContain(`${EX}root-page1 ${EX}root-page2`);
  });
});
