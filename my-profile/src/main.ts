import { MyProfileElement } from './my-profile.element';
import './main.css';

const tagName = 'my-profile';

if (!customElements.get(tagName)) {
  customElements.define(tagName, MyProfileElement);
}

export { MyProfileElement } from './my-profile.element';
export type {
  ProfileContext,
  ProfileUpdateRequestedDetail,
  ProfileUpdateState,
  ProfileUser,
} from './contract';
