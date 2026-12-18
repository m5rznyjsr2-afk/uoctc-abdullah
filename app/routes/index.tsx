import { createFileRoute } from '@tanstack/react-router';
import { Home } from '@salla.sa/twilight-theme-engine/routes/home';
import type { HomeLoaderData } from '@salla.sa/twilight-theme-engine/routes/home';
import { HomeSkeleton } from '@salla.sa/twilight-theme-engine/skeleton';
import { withHead } from '@salla.sa/twilight-theme-engine/tanstack';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { UoHome } from '../components/uoctc/home/UoHome';
import { drawsUoctcDefaults, UOCTC_HOME_SETTING } from '../components/uoctc/home/homeLayout';
import { useThemeValues } from '../components/uoctc/themeSettings';

export const Route = createFileRoute('/{-$locale}/')({
  loader: ({ params }): Promise<HomeLoaderData> => Home.loader({ locale: params.locale }),
  head: withHead(Home),
  pendingComponent: () => <HomeSkeleton />,
  component: HomeComponent,
});

/**
 * The centre's home blocks (the hero, «كيف يمكننا مساعدتك؟», «اتخذ قرارك المهني بمعرفة») are
 * home blocks the merchant places and fills in the theme editor. twilight.json cannot place
 * them on a store (the dashboard reads no default layout for home blocks), so while the
 * merchant has placed none of them the page draws all three with their defaults first, then
 * the store's blocks as they are, unless the merchant turned that off (`uoctc_home_sections`).
 * The store's list goes to the engine untouched, so the theme editor keeps moving and
 * previewing its blocks in place.
 */
function HomeComponent() {
  const data: HomeLoaderData = Route.useLoaderData();
  const defaults = drawsUoctcDefaults(data.components, useThemeValues()[UOCTC_HOME_SETTING]);
  return (
    <>
      {defaults && <UoHome />}
      <div className="uo-home-blocks">
        {data.components.length || !defaults ? (
          <Home.Component {...data} />
        ) : (
          // No blocks: the engine would list the latest products here; the centre's sections
          // above stand alone, as before.
          <>
            <HookSlot name="home:start" />
            <HookSlot name="home:content" />
            <HookSlot name="home:end" />
          </>
        )}
      </div>
    </>
  );
}
