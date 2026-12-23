package me.samirajaj.notrace.cloud

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import me.samirajaj.notrace.MainApplication

internal class CloudJobs(context: Context) {
    private val jobs = checkNotNull(context.getSystemService(JobScheduler::class.java))
    private val service = ComponentName(context, CloudJobService::class.java)

    private fun request(id: Int) = JobInfo.Builder(id, service)
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
        .setPersisted(true)

    fun periodic() {
        if (jobs.getPendingJob(301) == null) {
            jobs.schedule(request(301).setPeriodic(15 * 60_000L).build())
        }
    }

    fun kick() {
        if (jobs.getPendingJob(302) == null) {
            jobs.schedule(request(302).setMinimumLatency(1500).build())
        }
    }

    fun cancel() {
        jobs.cancel(301)
        jobs.cancel(302)
    }
}

class CloudJobService : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        val cloud = (application as MainApplication).archive.cloud
        cloud.sync { retry -> jobFinished(params, retry && params.jobId == 302) }
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean = params.jobId == 302
}
