import { MyProfileElement } from './my-profile.element';
import { MICRO_APP_ELEMENT } from './micro-app-manifest';
import './main.css';

if (!customElements.get(MICRO_APP_ELEMENT)) {
  customElements.define(MICRO_APP_ELEMENT, MyProfileElement);
}

export { MyProfileElement } from './my-profile.element';
export type {
  ProfileContext,
  ProfileUpdateRequestedDetail,
  ProfileUpdateState,
  ProfileUser,
} from './contract';
