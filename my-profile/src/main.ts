import { MyProfileElement } from './my-profile.element';

const tagName = 'my-profile';

if (!customElements.get(tagName)) {
  customElements.define(tagName, MyProfileElement);
}

export { MyProfileElement } from './my-profile.element';
export type {
  ProfileContext,
  ProfileUpdateRequestedDetail,
  ProfileUser,
} from './contract';
