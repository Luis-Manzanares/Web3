// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract SimpleTransfer {
    struct Transfer {
        address from;
        address to;
        uint256 amount;
        uint256 timestamp;
        string message;
    }
    
    Transfer[] public transfers;
    
    event TransferExecuted(
        address indexed from,
        address indexed to,
        uint256 amount,
        uint256 timestamp,
        string message
    );
    
    function executeTransfer(address payable _to, string memory _message) external payable {
        require(_to != address(0), "Invalid recipient address");
        require(msg.value > 0, "Amount must be greater than 0");
        
        _to.transfer(msg.value);
        
        transfers.push(Transfer({
            from: msg.sender,
            to: _to,
            amount: msg.value,
            timestamp: block.timestamp,
            message: _message
        }));
        
        emit TransferExecuted(msg.sender, _to, msg.value, block.timestamp, _message);
    }
    
    function getTransferHistory() external view returns (Transfer[] memory) {
        return transfers;
    }
    
    function getTransferCount() external view returns (uint256) {
        return transfers.length;
    }
    
    function getTransferByIndex(uint256 index) external view returns (Transfer memory) {
        require(index < transfers.length, "Transfer index out of bounds");
        return transfers[index];
    }
}