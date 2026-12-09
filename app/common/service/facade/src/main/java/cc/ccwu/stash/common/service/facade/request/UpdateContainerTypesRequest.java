package cc.ccwu.stash.common.service.facade.request;

import cc.ccwu.stash.common.service.facade.dto.ContainerTypeDTO;

import java.util.List;

public class UpdateContainerTypesRequest {
    private List<ContainerTypeDTO> containerTypes;

    public List<ContainerTypeDTO> getContainerTypes() {
        return containerTypes;
    }

    public void setContainerTypes(List<ContainerTypeDTO> containerTypes) {
        this.containerTypes = containerTypes;
    }
}
