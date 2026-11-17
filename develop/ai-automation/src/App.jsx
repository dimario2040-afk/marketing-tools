import ScrollProgress from './fx/ScrollProgress.jsx';
import Nav from './sections/Nav.jsx';
import Hero from './sections/Hero.jsx';
import Stack from './sections/Stack.jsx';
import Demo from './sections/Demo.jsx';
import Stats from './sections/Stats.jsx';
import Gap from './sections/Gap.jsx';
import Process from './sections/Process.jsx';
import Bento from './sections/Bento.jsx';
import Pricing from './sections/Pricing.jsx';
import Faq from './sections/Faq.jsx';
import Cta from './sections/Cta.jsx';
import Footer from './sections/Footer.jsx';

export default function App() {
  return (
    <div className="grain relative min-h-screen overflow-x-clip">
      <ScrollProgress />
      <Nav />
      <main id="main">
        <Hero />
        <Stack />
        <Demo />
        <Stats />
        <Gap />
        <Process />
        <Bento />
        <Pricing />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </div>
  );
}
