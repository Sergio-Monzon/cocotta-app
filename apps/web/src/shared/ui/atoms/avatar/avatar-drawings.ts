import avocado from './drawings/avocado.svg?no-inline';
import broccoli from './drawings/broccoli.svg?no-inline';
import carrot from './drawings/carrot.svg?no-inline';
import chefHat from './drawings/chef-hat.svg?no-inline';
import lemon from './drawings/lemon.svg?no-inline';
import onion from './drawings/onion.svg?no-inline';
import pumpkin from './drawings/pumpkin.svg?no-inline';
import tomato from './drawings/tomato.svg?no-inline';

// Files of their own, never written into the code as `data:`, which the policy of the page refuses
// (`img-src`, `content-security-policy.ts`).

/** Our drawings for the image of a person (D-AVATAR), by the names that the API gives them. */
export const DRAWINGS = {
  tomato,
  lemon,
  avocado,
  broccoli,
  onion,
  carrot,
  pumpkin,
  chef_hat: chefHat,
};
