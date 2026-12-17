import { parseCsv } from './csv.util';

describe('parseCsv', () => {
    it('parses simple comma-separated rows', () => {
        const text = 'a,b,c\n1,2,3';
        expect(parseCsv(text)).toEqual([['a', 'b', 'c'], ['1', '2', '3']]);
    });

    it('handles quoted fields containing commas', () => {
        const text = 'name,note\n1,"clase media para abajo, amigable, popular"';
        expect(parseCsv(text)).toEqual([
            ['name', 'note'],
            ['1', 'clase media para abajo, amigable, popular'],
        ]);
    });

    it('handles escaped double quotes inside quoted fields', () => {
        const text = 'name\n"a ""quoted"" word"';
        expect(parseCsv(text)).toEqual([['name'], ['a "quoted" word']]);
    });

    it('handles empty fields', () => {
        const text = 'a,b,c\n1,,3';
        expect(parseCsv(text)).toEqual([['a', 'b', 'c'], ['1', '', '3']]);
    });
});
