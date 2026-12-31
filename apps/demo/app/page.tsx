import { FrontStory } from "../components/front/FrontStory";
import { LegacyHashRedirect } from "../components/front/LegacyHashRedirect";
import { SiteFooter } from "../components/site/SiteFooter";
import { SiteHeader } from "../components/site/SiteHeader";

export default function FrontPage() {
  return (
    <>
      <LegacyHashRedirect />
      <SiteHeader overlay />
      <main>
        <FrontStory />
      </main>
      <SiteFooter />
    </>
  );
}
