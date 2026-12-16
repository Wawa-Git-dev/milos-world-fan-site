import { UIProvider } from './context/UIContext';
import { LiveDataProvider } from './context/LiveDataContext';
import { Loader } from './components/Loader';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { Stats } from './components/Stats';
import { Featured } from './components/Featured';
import { VideoGallery } from './components/VideoGallery';
import { About } from './components/About';
import { Socials } from './components/Socials';
import { Community } from './components/Community';
import { Footer } from './components/Footer';
import { VideoModal } from './components/VideoModal';
import { Toasts } from './components/Toasts';
import { BackToTop } from './components/BackToTop';
import { SkyBackdrop } from './components/SkyBackdrop';

export default function App() {
  return (
    <LiveDataProvider>
    <UIProvider>
      <a
        href="#main"
        className="sr-only z-[100] rounded-full bg-moon px-4 py-2 font-bold text-night-950 focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <Loader />
      <SkyBackdrop />
      <Navbar />
      <main id="main">
        <Hero />
        <Stats />
        <Featured />
        <VideoGallery />
        <About />
        <Socials />
        <Community />
      </main>
      <Footer />
      <VideoModal />
      <Toasts />
      <BackToTop />
    </UIProvider>
    </LiveDataProvider>
  );
}
