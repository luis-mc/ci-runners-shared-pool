// The props of a home part: the content layer, passed by the page (it holds no words of its own).
import type { Content } from '../content.ts';

export interface ConceptProps {
  content: Content;
}
