import packed from '../../shared/words.txt?raw';
import { unpackDictionary, type Dictionary } from '../../shared/words';

let cached: Dictionary | null = null;

/** The same packed list the client loads, unpacked once per server instance. */
export const dictionary = (): Dictionary => {
  cached ??= unpackDictionary(packed);
  return cached;
};
