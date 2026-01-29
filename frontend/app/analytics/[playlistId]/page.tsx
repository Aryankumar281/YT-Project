"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { CoursePageProps } from "../../../types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

interface VideoAnalytics {
  id: string;
  title: string;
  duration: number;
  completed: boolean;
  lastPosition: number;
  notesCount: number;
  queriesCount: number;
  completionPercentage: number;
}

interface PlaylistAnalytics {
  playlist: {
    id: string;
    title: string;
    totalVideos: number;
    completedVideos: number;
    totalNotes: number;
    totalQueries: number;
    completionPercentage: number;
    avgCompletionPercentage: number;
  };
  videos: VideoAnalytics[];
  engagement: {
    timeline: any[];
  };
}

export default function AnalyticsPage({ params }: CoursePageProps) {
  const { data: session } = useSession();
  const { playlistId } = params;
  const router = useRouter();
  const [analytics, setAnalytics] = useState<PlaylistAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuthAndFetch = async () => {
      if (!session) {
        router.push("/auth/login");
        return;
      }
      
      fetchAnalytics();
    };
    
    checkAuthAndFetch();
  }, [params.playlistId, session, router]);

  const fetchAnalytics = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/analytics/playlist/${params.playlistId}`, {
        headers: {
          'Authorization': `Bearer ${(session as any)?.backendToken || (session as any)?.accessToken || (session as any)?.user?.accessToken}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setAnalytics(data);
      } else {
        console.error("Failed to fetch analytics");
      }
    } catch (error) {
      console.error("Error fetching analytics:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto py-10">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="border rounded-lg p-6">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-4"></div>
                <div className="h-8 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="container mx-auto py-10 text-center">
        <h2 className="text-xl font-semibold">Analytics not available</h2>
        <button 
          onClick={() => router.back()} 
          className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Back to Course
        </button>
      </div>
    );
  }

  // Prepare data for charts
  const videoProgressData = analytics.videos.map(video => ({
    name: video.title.substring(0, 20) + (video.title.length > 20 ? '...' : ''),
    progress: video.completionPercentage,
    notes: video.notesCount,
    queries: video.queriesCount
  }));

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

  const statsData = [
    { name: 'Completed', value: analytics.playlist.completedVideos },
    { name: 'Remaining', value: analytics.playlist.totalVideos - analytics.playlist.completedVideos },
  ];

  return (
    <div className="container mx-auto py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{analytics.playlist.title} - Analytics</h1>
        <p className="text-muted-foreground">Detailed learning progress and engagement metrics</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Videos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.playlist.totalVideos}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Completed Videos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.playlist.completedVideos}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Overall Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.playlist.completionPercentage}%</div>
            <Progress value={analytics.playlist.completionPercentage} className="mt-2" />
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Avg. Completion</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.playlist.avgCompletionPercentage}%</div>
            <Progress value={analytics.playlist.avgCompletionPercentage} className="mt-2" />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Video Progress Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Video Completion Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={videoProgressData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis domain={[0, 100]} />
                <Tooltip formatter={(value) => [`${value}%`, 'Progress']} />
                <Bar dataKey="progress" name="Completion %" fill="#8884d8" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Engagement Metrics */}
        <Card>
          <CardHeader>
            <CardTitle>Engagement Metrics</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={videoProgressData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="notes" name="Notes" fill="#82ca9d" />
                <Bar dataKey="queries" name="AI Queries" fill="#ffc658" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Completion Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Completion Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={statsData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                >
                  {statsData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Detailed Video Stats */}
        <Card>
          <CardHeader>
            <CardTitle>Detailed Video Statistics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {analytics.videos.map((video) => (
                <div key={video.id} className="border-b pb-3 last:border-0 last:pb-0">
                  <div className="flex justify-between items-center">
                    <h4 className="font-medium truncate max-w-[200px]">{video.title}</h4>
                    <span className="text-sm text-muted-foreground">{video.completionPercentage}%</span>
                  </div>
                  <Progress value={video.completionPercentage} className="mt-2" />
                  <div className="flex justify-between text-xs text-muted-foreground mt-1">
                    <span>Notes: {video.notesCount}</span>
                    <span>Queries: {video.queriesCount}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}