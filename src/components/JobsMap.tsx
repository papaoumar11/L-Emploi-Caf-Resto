import React, { useState, useEffect, useRef, useCallback } from 'react';
import { APIProvider, Map, AdvancedMarker, Pin, InfoWindow, useMap, MapControl, ControlPosition } from '@vis.gl/react-google-maps';
import { MarkerClusterer } from '@googlemaps/markerclusterer';
import type { Marker } from '@googlemaps/markerclusterer';
import { Plus, Minus, Maximize, Minimize, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';

const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  '';

export interface MapJobItem {
  id: string;
  position: google.maps.LatLngLiteral;
  title: string;
  companyName?: string;
  city?: string;
  salary?: string;
  category?: string;
}

interface JobsMapProps {
  jobs: MapJobItem[];
  hoveredJobId?: string | null;
  onSelectJob?: (jobId: string) => void;
}

const CustomZoomControl = () => {
  const map = useMap();

  return (
    <div className="flex flex-col bg-white dark:bg-dark-800 rounded-lg shadow-md border border-dark-100 dark:border-dark-700 overflow-hidden ml-4 mt-4 pointer-events-auto">
      <button
        onClick={() => map && map.setZoom((map.getZoom() || 6) + 1)}
        className="p-2 hover:bg-dark-50 dark:hover:bg-dark-700 text-dark-600 dark:text-dark-300 transition-colors border-b border-dark-100 dark:border-dark-700 focus:outline-none cursor-pointer"
        aria-label="Zoom avant"
      >
        <Plus className="w-5 h-5" />
      </button>
      <button
        onClick={() => map && map.setZoom((map.getZoom() || 6) - 1)}
        className="p-2 hover:bg-dark-50 dark:hover:bg-dark-700 text-dark-600 dark:text-dark-300 transition-colors focus:outline-none cursor-pointer"
        aria-label="Zoom arrière"
      >
        <Minus className="w-5 h-5" />
      </button>
    </div>
  );
};

const MapAutoPan = ({ jobs, activeJobId }: { jobs: MapJobItem[]; activeJobId: string | null }) => {
  const map = useMap();
  useEffect(() => {
    if (!map || !activeJobId) return;
    const job = jobs.find((j) => j.id === activeJobId);
    if (job) {
      map.panTo(job.position);
      if ((map.getZoom() || 6) < 10) {
        map.setZoom(11);
      }
    }
  }, [map, jobs, activeJobId]);
  return null;
};

const ClusteredMarkers = ({
  jobs,
  activeJobId,
  setSelectedJobId,
  getMarkerProps,
}: {
  jobs: MapJobItem[];
  activeJobId: string | null;
  setSelectedJobId: (id: string | null) => void;
  getMarkerProps: (cat?: string, active?: boolean) => { background: string; borderColor: string; scale: number };
}) => {
  const map = useMap();
  const [markers, setMarkers] = useState<{ [key: string]: Marker }>({});
  const clusterer = useRef<MarkerClusterer | null>(null);

  useEffect(() => {
    if (!map) return;
    if (!clusterer.current) {
      clusterer.current = new MarkerClusterer({ map });
    }
  }, [map]);

  useEffect(() => {
    clusterer.current?.clearMarkers();
    clusterer.current?.addMarkers(Object.values(markers));
  }, [markers, jobs]);

  const setMarkerRef = useCallback((marker: Marker | null, key: string) => {
    setMarkers((prev) => {
      if ((marker && prev[key]) || (!marker && !prev[key])) return prev;
      if (marker) return { ...prev, [key]: marker };
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  return (
    <>
      {jobs.map((job) => {
        const isActive = activeJobId === job.id;
        const markerProps = getMarkerProps(job.category, isActive);
        return (
          <AdvancedMarker
            key={job.id}
            ref={(marker) => setMarkerRef(marker as unknown as Marker, job.id)}
            position={job.position}
            title={job.title}
            onClick={() => setSelectedJobId(job.id)}
            className={`transition-all duration-300 ${isActive ? 'z-50 scale-125' : 'z-auto scale-100'}`}
          >
            <Pin
              background={markerProps.background}
              glyphColor="#fff"
              borderColor={markerProps.borderColor}
              scale={markerProps.scale}
            />
          </AdvancedMarker>
        );
      })}
    </>
  );
};

export default function JobsMap({ jobs, hoveredJobId, onSelectJob }: JobsMapProps) {
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activeJobId = hoveredJobId || selectedJobId;

  const getMarkerProps = (category?: string, isActive?: boolean) => {
    const scale = isActive ? 1.2 : 1;
    const cat = (category || '').toLowerCase();
    if (cat.includes('cuisine') || cat.includes('pâtisserie')) {
      return { background: '#22c55e', borderColor: '#16a34a', scale };
    }
    if (cat.includes('salle') || cat.includes('service') || cat.includes('bar')) {
      return { background: '#3b82f6', borderColor: '#2563eb', scale };
    }
    if (cat.includes('management') || cat.includes('réception')) {
      return { background: '#f97316', borderColor: '#ea580c', scale };
    }
    return { background: '#e63946', borderColor: '#d02334', scale };
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch((err) => {
        console.error(`Erreur plein écran : ${err.message}`);
      });
    } else if (document.exitFullscreen) {
      void document.exitFullscreen();
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY';

  if (!hasValidKey) {
    const cityCounts = jobs.reduce<Record<string, number>>((acc, job) => {
      const city = job.city || 'Maroc';
      acc[city] = (acc[city] || 0) + 1;
      return acc;
    }, {});
    const cityEntries = Object.entries(cityCounts);

    return (
      <div className="bg-white dark:bg-dark-800 rounded-xl border border-dark-200 dark:border-dark-700 w-full h-full min-h-[420px] flex flex-col justify-between p-6 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-primary-500 font-semibold text-sm mb-2">
            <MapPin className="w-4 h-4" /> Carte interactive Google Maps (configuration requise)
          </div>
          <p className="text-dark-600 dark:text-dark-300 text-sm mb-4">
            Ajoutez la variable <code className="px-1.5 py-0.5 rounded bg-dark-100 dark:bg-dark-900 text-xs">GOOGLE_MAPS_PLATFORM_KEY</code> dans Paramètres &gt; Secrets pour afficher la carte interactive avec clustering.
          </p>
        </div>

        <div className="bg-dark-50 dark:bg-dark-900 rounded-xl p-4 border border-dark-100 dark:border-dark-700 flex-1 overflow-y-auto">
          <h4 className="text-xs font-bold uppercase tracking-wider text-dark-500 dark:text-dark-400 mb-3">
            Répartition géographique des offres ({jobs.length})
          </h4>
          {cityEntries.length === 0 ? (
            <p className="text-sm text-dark-500 dark:text-dark-400">Aucune offre localisée pour ces critères.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {cityEntries.map(([cityName, count]) => (
                <div
                  key={cityName}
                  className="flex items-center justify-between p-3 rounded-lg bg-white dark:bg-dark-800 border border-dark-100 dark:border-dark-700"
                >
                  <span className="font-semibold text-sm text-dark-900 dark:text-white flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-primary-500" /> {cityName}
                  </span>
                  <span className="text-xs font-bold px-2 py-1 rounded bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400">
                    {count} {count > 1 ? 'offres' : 'offre'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const defaultCenter = jobs[0]?.position || { lat: 33.5731, lng: -7.5898 };

  return (
    <div
      ref={containerRef}
      className={`w-full ${isFullscreen ? 'h-screen rounded-none' : 'h-full min-h-[560px] rounded-xl'} overflow-hidden border border-dark-100 dark:border-dark-700 shadow-sm relative bg-white dark:bg-dark-900`}
    >
      <APIProvider apiKey={API_KEY} version="weekly">
        <Map
          defaultCenter={defaultCenter}
          defaultZoom={jobs.length === 1 ? 12 : 6}
          mapId="JOBS_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
          disableDefaultUI={true}
        >
          <MapAutoPan jobs={jobs} activeJobId={activeJobId} />

          <MapControl position={ControlPosition.LEFT_CENTER}>
            <CustomZoomControl />
          </MapControl>

          <MapControl position={ControlPosition.TOP_RIGHT}>
            <div className="flex bg-white dark:bg-dark-800 rounded-lg shadow-md border border-dark-100 dark:border-dark-700 overflow-hidden mr-4 mt-4 pointer-events-auto">
              <button
                onClick={toggleFullscreen}
                className="p-2 hover:bg-dark-50 dark:hover:bg-dark-700 text-dark-600 dark:text-dark-300 transition-colors focus:outline-none cursor-pointer"
                aria-label="Basculer le mode plein écran"
              >
                {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
              </button>
            </div>
          </MapControl>

          <ClusteredMarkers
            jobs={jobs}
            activeJobId={activeJobId}
            setSelectedJobId={(id) => {
              setSelectedJobId(id);
              if (id && onSelectJob) onSelectJob(id);
            }}
            getMarkerProps={getMarkerProps}
          />

          {activeJobId !== null &&
            (() => {
              const selectedJob = jobs.find((j) => j.id === activeJobId);
              if (!selectedJob) return null;
              return (
                <InfoWindow position={selectedJob.position} onCloseClick={() => setSelectedJobId(null)}>
                  <div className="p-1 max-w-[220px]">
                    <h3 className="font-bold text-gray-900 text-sm mb-1">{selectedJob.title}</h3>
                    {selectedJob.companyName && (
                      <p className="text-gray-600 text-xs">{selectedJob.companyName}</p>
                    )}
                    {selectedJob.salary && (
                      <p className="text-primary-600 font-semibold text-xs mt-1">{selectedJob.salary}</p>
                    )}
                    <Link
                      to={`/jobs/${selectedJob.id}`}
                      className="inline-block mt-2 text-xs font-semibold text-primary-600 hover:underline"
                    >
                      Voir l'offre →
                    </Link>
                  </div>
                </InfoWindow>
              );
            })()}

          <MapControl position={ControlPosition.RIGHT_BOTTOM}>
            <div className="bg-white dark:bg-dark-800 p-3 rounded-lg shadow-md border border-dark-100 dark:border-dark-700 z-10 pointer-events-auto mr-4 mb-6">
              <h4 className="text-xs font-bold text-dark-900 dark:text-white mb-2 uppercase tracking-wider">
                Secteurs
              </h4>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-[#f97316]" />
                  <span className="text-dark-600 dark:text-dark-300">Management / Réception</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-[#22c55e]" />
                  <span className="text-dark-600 dark:text-dark-300">Cuisine / Pâtisserie</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-[#3b82f6]" />
                  <span className="text-dark-600 dark:text-dark-300">Salle / Bar</span>
                </div>
              </div>
            </div>
          </MapControl>
        </Map>
      </APIProvider>
    </div>
  );
}
