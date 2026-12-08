const assert = require('node:assert/strict');
const { decodeScopes, findScopeProblems } = require('../../../helpers/decodedScopes.js');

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

let combinedMap = null;
let combinedCode = null;

module.exports = defineTest({
	description: 'adds the ranges to the scopes of a load map that the combined sourcemap returns',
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
				// The first transform, so that the module has no other map than the load map
				// when the combined map is requested.
				name: 'combined-sourcemap',
				transform(code, id) {
					if (!id.endsWith('transformed.js')) {
						return null;
					}
					combinedMap = this.getCombinedSourcemap();
					combinedCode = code;
					return null;
				}
			}
		]
	},
	test() {
		const serializedCombinedMap = JSON.parse(combinedMap.toString());
		const { generatedRanges, originalScopes } = decodeScopes(serializedCombinedMap);
		assert.deepEqual(combinedMap.scopes, ['BGAAA,CBA']);
		assert.equal(generatedRanges.length, 1);
		assert.equal(serializedCombinedMap.names[originalScopes[0][0].kind], 'module');
		assert.equal(originalScopes[0][0].isStackFrame, true);
		assert.deepEqual(findScopeProblems(serializedCombinedMap, combinedCode), []);
	}
});
