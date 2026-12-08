const assert = require('node:assert/strict');
const { decodeScopes } = require('../../../helpers/decodedScopes.js');

const loadedCode = 'export const value = 42;\n';

// A module scope covering the whole original file.
const loadMap = {
	version: 3,
	file: 'transformed.js',
	mappings: 'AAAA',
	names: ['module'],
	scopes: ['BGAAA,CBA'],
	sources: ['original.js'],
	sourcesContent: [loadedCode]
};

let combinedScopes = null;
let combinedRanges = null;

module.exports = defineTest({
	description:
		'keeps the scopes of the combined sourcemap when its mappings cannot be used to generate ranges',
	formats: ['es'],
	options: {
		plugins: [
			{
				name: 'load-with-scopes',
				load(id) {
					return id.endsWith('transformed.js') ? { code: loadedCode, map: loadMap } : null;
				}
			},
			{
				name: 'invalid-mapping',
				transform(code, id) {
					return id.endsWith('transformed.js')
						? {
								code,
								map: {
									mappings: [[[-1, 0, 0, 0]]],
									names: [],
									sources: ['transformed.js'],
									version: 3
								}
							}
						: null;
				}
			},
			{
				name: 'combined-sourcemap',
				transform(code, id) {
					if (!id.endsWith('transformed.js')) {
						return null;
					}
					const combinedMap = this.getCombinedSourcemap();
					combinedScopes = combinedMap.scopes;
					combinedRanges = combinedMap.ranges;
					return null;
				}
			}
		]
	},
	test(_code, map) {
		// The mappings of the previous plugin cannot be turned into ranges, but that must not
		// make reading the combined map fail, and must not lose the scopes either.
		assert.deepEqual(combinedScopes, ['BGAAA,CBA']);
		assert.equal(combinedRanges, undefined);
		// The plugin scopes survive next to the scopes derived from the analysis of main.js.
		const { originalScopes } = decodeScopes(map);
		const originalIndex = map.sources.findIndex(source => source.endsWith('original.js'));
		const mainIndex = map.sources.findIndex(source => source.endsWith('main.js'));
		assert.ok(originalIndex >= 0 && mainIndex >= 0);
		assert.equal(map.names[originalScopes[originalIndex][0].kind], 'module');
		assert.ok(originalScopes[mainIndex][0].variables.length > 0);
	}
});
