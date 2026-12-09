package cc.ccwu.stash.common.service.facade.result;

public class HealthResult extends BaseResult {

    private String service;
    private long timestamp;

    public HealthResult() {
        super(true);
    }

    public HealthResult(String service, long timestamp) {
        super(true);
        this.service = service;
        this.timestamp = timestamp;
    }

    public String getService() {
        return service;
    }

    public void setService(String service) {
        this.service = service;
    }

    public long getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(long timestamp) {
        this.timestamp = timestamp;
    }
}
