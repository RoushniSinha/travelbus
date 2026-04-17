import React from 'react';
import { motion } from 'framer-motion';
import { MapContainer, TileLayer, Marker, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { Shield, MapPin, Navigation } from 'lucide-react';
import { getCityCoords } from '../../lib/cityCoords';
import { useNavigate } from 'react-router-dom';

interface LiveTrackerCardProps {
  fromCity?: string;
  toCity?: string;
  busNumber?: string;
  compact?: boolean;
}

export default function LiveTrackerCard({ 
  fromCity = 'Mumbai', 
  toCity = 'Pune', 
  busNumber = 'ELITE-001',
  compact = false 
}: LiveTrackerCardProps) {
  const navigate = useNavigate();
  const fromCoords = getCityCoords(fromCity);
  const toCoords = getCityCoords(toCity);
  const positions: [number, number][] = [fromCoords, toCoords];
  
  // Simulated current position (40% along the route)
  const currentBusPos: [number, number] = [
    fromCoords[0] + (toCoords[0] - fromCoords[0]) * 0.4,
    fromCoords[1] + (toCoords[1] - fromCoords[1]) * 0.4
  ];

  const busIcon = L.divIcon({
    className: 'custom-bus-icon-card',
    html: `<div class="bg-red-600 p-1.5 rounded-lg shadow-lg border-2 border-white"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s1-1 1-2V7s0-1-1-1h-3"/><path d="M18 5v14"/><path d="M2 8v8a2 2 0 0 0 2 2h14"/><path d="M2 14h12"/><path d="M2 10h12"/><circle cx="7" cy="18" r="2"/><circle cx="15" cy="18" r="2"/></svg></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14]
  });

  if (compact) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden group cursor-pointer"
        onClick={() => navigate(`/live-tracking?bus=${busNumber}&from=${fromCity}&to=${toCity}`)}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Live: {busNumber}</span>
          </div>
          <Navigation className="w-3 h-3 text-slate-400" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-tight">{fromCity}</p>
            <div className="h-0.5 w-full bg-slate-100 dark:bg-slate-800 my-1 relative">
              <div className="absolute top-1/2 left-[40%] -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-red-600"></div>
            </div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-tight text-right">{toCity}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold text-slate-500 uppercase">On Route</p>
            <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">Active</p>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-white dark:bg-slate-900 p-6 rounded-[40px] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden relative group transition-all"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-black text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500 flex items-center gap-2">
          <Shield className="w-3 h-3 text-red-600" /> Live Route Tracker
        </h3>
        <div className="flex items-center gap-2 bg-green-50 dark:bg-green-900/20 px-3 py-1 rounded-full">
          <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
          <span className="text-[8px] font-black text-green-600 uppercase tracking-widest">Active</span>
        </div>
      </div>

      <div className="h-48 rounded-[32px] overflow-hidden border border-slate-100 dark:border-slate-800 shadow-inner relative z-0 mb-6">
        <MapContainer center={fromCoords} zoom={5} style={{ height: '100%', width: '100%', background: '#f8fafc' }} scrollWheelZoom={false} zoomControl={false} dragging={false}>
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          <Marker position={fromCoords} />
          <Marker position={toCoords} />
          <Polyline positions={positions} color="#dc2626" weight={3} dashArray="8, 8" />
          <Marker position={currentBusPos} icon={busIcon} />
        </MapContainer>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center text-slate-400">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Current Fleet Info</p>
              <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">{busNumber} Tracking</h4>
            </div>
          </div>
          <button 
            onClick={() => navigate(`/live-tracking?bus=${busNumber}&from=${fromCity}&to=${toCity}`)}
            className="bg-slate-900 dark:bg-slate-800 text-white px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-600 transition-all shadow-lg"
          >
            Track Bus
          </button>
        </div>
      </div>
    </motion.div>
  );
}
