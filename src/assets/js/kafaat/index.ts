import { mountSections } from './sections';
import { init as media } from './media';
import { init as banners } from './banners';
import { init as featured } from './featured';
import { routes, settings, reveal } from './shared';
import { t } from './i18n';
import { isTrainingCategoryName } from './storeCatalog';
import { init as shell } from './shell';
import { init as home } from './home';
import { init as business } from './business';
import { init as resources } from './resources';
import { init as training } from './training';
import { init as certifications } from './certifications';
import { init as professional } from './professional';
import { init as preview } from './career-network-preview';

Object.assign(window, {kafaat: {routes, settings, t, isTrainingCategoryName}});
const views: Record<string, () => void> = {business,resources,training,certifications,professional,preview};

function boot() {
  reveal();
  shell();
  if (document.querySelector('.uo-home-blocks')) {
    media();
    banners();
    featured();
  }
  if (document.querySelector('[data-site-page="home"], .s-block--uoctc-partners')) home();
  const page = document.querySelector<HTMLElement>('[data-kafaat-page]')?.dataset.kafaatPage;
  if (page && Object.hasOwn(views, page)) views[page]();
  else mountSections(views, reveal);
  reveal();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once:true});
else boot();
