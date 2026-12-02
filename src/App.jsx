import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import RequireAuth from './components/RequireAuth'
import Home from './pages/Home'
import About from './pages/About'
import Intro from './pages/Intro'
import Members from './pages/Members'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Profile from './pages/Profile'
import ProfileEdit from './pages/ProfileEdit'
import Projects from './pages/Projects'
import ProjectDetail from './pages/ProjectDetail'
import ProjectEditor from './pages/ProjectEditor'
import Admin from './pages/Admin'
import Notices from './pages/Notices'
import NoticeDetail from './pages/NoticeDetail'
import NoticeEditor from './pages/NoticeEditor'
import Gallery from './pages/Gallery'
import GalleryDetail from './pages/GalleryDetail'
import GalleryEditor from './pages/GalleryEditor'
import NotFound from './pages/NotFound'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/intro" element={<Intro />} />
        <Route path="/members" element={<Members />} />
        <Route path="/etc" element={<About />} />

        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
        <Route path="/profile/edit" element={<RequireAuth><ProfileEdit /></RequireAuth>} />

        <Route path="/projects" element={<Projects />} />
        <Route path="/projects/new" element={<RequireAuth member><ProjectEditor /></RequireAuth>} />
        <Route path="/projects/:id" element={<ProjectDetail />} />
        <Route path="/projects/:id/edit" element={<RequireAuth member><ProjectEditor /></RequireAuth>} />

        <Route path="/notices" element={<Notices />} />
        <Route path="/notices/new" element={<RequireAuth member><NoticeEditor /></RequireAuth>} />
        <Route path="/notices/:id" element={<NoticeDetail />} />
        <Route path="/notices/:id/edit" element={<RequireAuth member><NoticeEditor /></RequireAuth>} />

        <Route path="/gallery" element={<Gallery />} />
        <Route path="/gallery/new" element={<RequireAuth member><GalleryEditor /></RequireAuth>} />
        <Route path="/gallery/:id" element={<GalleryDetail />} />
        <Route path="/gallery/:id/edit" element={<RequireAuth member><GalleryEditor /></RequireAuth>} />

        <Route path="/admin" element={<RequireAuth admin><Admin /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
