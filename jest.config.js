module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    testRegex: '(/tests/.*|(\\.|/)(test|spec))\\.[jt]s$',
    moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
    testPathIgnorePatterns: ['/node_modules/', '/dist/', '/worldTest/'],
    // Count every source module, including files no test imports yet, so a
    // new untested module cannot silently disappear from the report.
    collectCoverageFrom: [
        'src/**/*.ts',
        'worldTest/core/**/*.ts',
        'worldTest/web/src/**/*.{ts,tsx}',
        '!**/*.d.ts',
        '!**/node_modules/**',
        '!worldTest/core/**/index.ts',
    ],
    // Conservative floor: raise it as the suite grows instead of lowering it.
    coverageThreshold: {
        global: {
            statements: 25,
            branches: 20,
            functions: 20,
            lines: 25,
        },
    },
    passWithNoTests: true,
};
