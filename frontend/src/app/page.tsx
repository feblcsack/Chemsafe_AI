"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Spotlight } from "@/components/ui/spotlight";
import { ScanGrid } from "@/components/ui/scan-grid";
import { TextReveal } from "@/components/ui/text-reveal";
import { AnimatedGradient } from "@/components/ui/animated-gradient";
import { FloatingIcons } from "@/components/ui/floating-icons";
import { FeatureCard } from "@/components/ui/feature-card";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  ArrowUpRight, 
  ScanLine, 
  ShieldCheck, 
  Zap, 
  Lock, 
  Eye, 
  Globe,
  CheckCircle,
  Sparkles,
  ArrowRight,
  Trophy,
  Target
} from "lucide-react";

const features = [
  {
    icon: Eye,
    title: "Real-time Detection",
    description: "Instantly identify GHS pictograms with AI-powered computer vision",
    gradient: "from-hazard/20 to-yellow-500/10"
  },
  {
    icon: Lock,
    title: "Privacy First",
    description: "All processing happens on your device. Your images never leave your browser",
    gradient: "from-safe/20 to-green-500/10"
  },
  {
    icon: Zap,
    title: "Lightning Fast",
    description: "Optimized ONNX models deliver results in milliseconds",
    gradient: "from-blue-500/20 to-cyan-500/10"
  },
  {
    icon: ShieldCheck,
    title: "Workplace Safety",
    description: "Live PPE monitoring and automated compliance for teams",
    gradient: "from-purple-500/20 to-pink-500/10"
  },
  {
    icon: Globe,
    title: "Works Everywhere",
    description: "Browser-based, no installation required",
    gradient: "from-orange-500/20 to-red-500/10"
  },
  {
    icon: Trophy,
    title: "Gamified Learning",
    description: "Collect Hazmons and master chemical safety",
    gradient: "from-indigo-500/20 to-purple-500/10"
  }
];

const hazmons = [
  { name: "Ignivore", type: "Flammable", icon: "🔥", color: "from-red-500 to-orange-500" },
  { name: "Oxidrax", type: "Oxidizing", icon: "⚡", color: "from-yellow-400 to-yellow-600" },
  { name: "Detonyx", type: "Explosive", icon: "💥", color: "from-orange-600 to-red-600" },
  { name: "Corrolith", type: "Corrosive", icon: "🧪", color: "from-green-500 to-teal-600" },
  { name: "Venomask", type: "Toxic", icon: "☠️", color: "from-purple-600 to-purple-800" },
];

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      {/* Hero Section */}
      <section className="relative min-h-screen flex flex-col items-center justify-center px-6 py-20">
        <ScanGrid />
        <Spotlight />
        <AnimatedGradient />
        <FloatingIcons />

        <div className="relative z-10 flex flex-col items-center text-center max-w-4xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <Badge variant="default" className="mb-6 px-4 py-2">
              <Sparkles size={14} className="mr-1" /> 
              AI-Powered Chemical Safety
            </Badge>
          </motion.div>

          <motion.h1 
            className="font-display text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.05] mb-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            <TextReveal text="Recognize chemical hazards" />
            <br />
            <TextReveal
              text="the instant your camera sees them"
              className="bg-gradient-to-r from-hazard via-yellow-300 to-hazard bg-clip-text text-transparent"
            />
          </motion.h1>

          <motion.p 
            className="text-steel text-lg max-w-2xl text-balance leading-relaxed mb-12"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            Detect GHS hazard pictograms in real-time using advanced AI—directly in your browser. 
            Collect Hazmons to master chemical safety. No photos leave your device.
          </motion.p>

          <motion.div 
            className="flex flex-col sm:flex-row gap-4 mb-16"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            <Link href="/scan">
              <Button size="lg" className="text-base px-8 group">
                <ScanLine size={18} />
                Start Scanning Free
                <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
            
            <Link href="/login">
              <Button size="lg" variant="outline" className="text-base px-8 group border-white/20 hover:border-hazard/40">
                <ShieldCheck size={18} />
                Workplace Safety
                <ArrowUpRight size={16} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </Button>
            </Link>
          </motion.div>

          {/* Quick Action Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-3xl">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
            >
              <Link href="/scan">
                <Card className="group h-full p-1 hover:border-hazard/40 transition-all duration-300 hover:shadow-[0_0_30px_-5px_rgba(242,183,7,0.3)]">
                  <CardHeader className="p-6">
                    <div className="flex items-center justify-between mb-3">
                      <div className="p-2 rounded-lg bg-hazard/10">
                        <ScanLine className="text-hazard" size={24} />
                      </div>
                      <ArrowUpRight
                        size={18}
                        className="text-steel group-hover:text-hazard group-hover:translate-x-1 group-hover:-translate-y-1 transition-all"
                      />
                    </div>
                    <CardTitle className="text-xl mb-2">Household Scanner</CardTitle>
                    <CardDescription className="text-base">
                      Check cleaning products or chemicals at home. Instant results, no account needed.
                    </CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.5 }}
            >
              <Link href="/login">
                <Card className="group h-full p-1 hover:border-safe/40 transition-all duration-300 hover:shadow-[0_0_30px_-5px_rgba(46,204,113,0.3)]">
                  <CardHeader className="p-6">
                    <div className="flex items-center justify-between mb-3">
                      <div className="p-2 rounded-lg bg-safe/10">
                        <ShieldCheck className="text-safe" size={24} />
                      </div>
                      <ArrowUpRight
                        size={18}
                        className="text-steel group-hover:text-safe group-hover:translate-x-1 group-hover:-translate-y-1 transition-all"
                      />
                    </div>
                    <CardTitle className="text-xl mb-2">Workplace Safety Suite</CardTitle>
                    <CardDescription className="text-base">
                      Zone assessment, PPE tracking, and live compliance monitoring for teams.
                    </CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="relative py-20 px-6 border-t border-white/10">
        <AnimatedGradient />
        <div className="relative z-10 max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <Badge className="mb-4">
              <Sparkles size={14} className="mr-1" />
              Features
            </Badge>
            <h2 className="font-display text-3xl md:text-5xl font-bold mb-4">
              Everything You Need for Chemical Safety
            </h2>
            <p className="text-steel text-lg max-w-2xl mx-auto">
              Advanced AI technology meets intuitive design
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <FeatureCard key={index} {...feature} delay={index * 0.1} />
            ))}
          </div>
        </div>
      </section>

      {/* Hazmon Collection Section */}
      <section className="relative py-20 px-6 border-t border-white/10">
        <AnimatedGradient />
        <div className="relative z-10 max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-12"
          >
            <Badge className="mb-4 bg-gradient-to-r from-hazard/20 to-purple-500/20">
              <Trophy size={14} className="mr-1" />
              Gamified Learning
            </Badge>
            <h2 className="font-display text-3xl md:text-5xl font-bold mb-4">
              Collect Hazmons, Master Chemical Safety
            </h2>
            <p className="text-steel text-lg max-w-2xl mx-auto">
              Transform hazard recognition into an engaging journey. Each GHS scan unlocks 
              a unique Hazmon character with real safety information.
            </p>
          </motion.div>

          {/* Hazmon Preview Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-12">
            {hazmons.map((hazmon, index) => (
              <motion.div
                key={hazmon.name}
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.1 }}
                className="group"
              >
                <Card className="border-white/10 hover:border-white/30 transition-all hover:scale-105 cursor-pointer">
                  <CardContent className="pt-6 text-center">
                    <div
                      className={`w-16 h-16 mx-auto mb-3 rounded-full bg-gradient-to-br ${hazmon.color} flex items-center justify-center text-3xl`}
                    >
                      {hazmon.icon}
                    </div>
                    <h4 className="font-display font-bold text-paper text-sm mb-1">
                      {hazmon.name}
                    </h4>
                    <p className="text-steel text-xs">{hazmon.type}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* How it Works */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <Card className="h-full border-hazard/30 bg-hazard/5">
                <CardContent className="pt-6">
                  <div className="bg-hazard/20 w-12 h-12 rounded-full flex items-center justify-center mb-4">
                    <ScanLine className="text-hazard" size={24} />
                  </div>
                  <h3 className="font-display font-bold text-paper mb-2">1. Scan Label</h3>
                  <p className="text-steel text-sm">
                    Point your camera at any GHS hazard pictogram
                  </p>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              <Card className="h-full border-purple-500/30 bg-purple-500/5">
                <CardContent className="pt-6">
                  <div className="bg-purple-500/20 w-12 h-12 rounded-full flex items-center justify-center mb-4">
                    <Trophy className="text-purple-400" size={24} />
                  </div>
                  <h3 className="font-display font-bold text-paper mb-2">2. Discover Hazmon</h3>
                  <p className="text-steel text-sm">
                    Unlock unique character for that hazard type
                  </p>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.4 }}
            >
              <Card className="h-full border-safe/30 bg-safe/5">
                <CardContent className="pt-6">
                  <div className="bg-safe/20 w-12 h-12 rounded-full flex items-center justify-center mb-4">
                    <CheckCircle className="text-safe" size={24} />
                  </div>
                  <h3 className="font-display font-bold text-paper mb-2">3. Learn Safety</h3>
                  <p className="text-steel text-sm">
                    View real GHS facts and PPE requirements
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative py-32 px-6">
        <AnimatedGradient />
        <FloatingIcons />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="relative z-10 max-w-4xl mx-auto text-center"
        >
          <div className="relative p-12 rounded-3xl border border-hazard/30 bg-gradient-to-br from-hazard/10 via-ink/50 to-safe/10 backdrop-blur-xl overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(242,183,7,0.15),transparent_70%)]" />
            
            <div className="relative">
              <h2 className="font-display text-4xl md:text-5xl font-bold mb-6">
                Ready to Enhance Your Safety?
              </h2>
              <p className="text-steel text-lg mb-8 max-w-2xl mx-auto">
                Start scanning chemical labels and build your Hazmon collection today
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/scan">
                  <Button size="lg" className="text-base px-10 group">
                    <Target size={18} />
                    Try Free Scanner
                    <Sparkles size={16} className="group-hover:rotate-12 transition-transform" />
                  </Button>
                </Link>
                
                <Link href="/login">
                  <Button size="lg" variant="outline" className="text-base px-10 border-white/20 hover:border-hazard/40">
                    <ShieldCheck size={18} />
                    Workplace Login
                  </Button>
                </Link>
              </div>

              <div className="flex items-center justify-center gap-6 mt-8 text-sm text-steel flex-wrap">
                <div className="flex items-center gap-2">
                  <CheckCircle size={16} className="text-safe" />
                  No account required
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle size={16} className="text-safe" />
                  100% Private
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle size={16} className="text-safe" />
                  Works offline
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </section>
    </main>
  );
}
